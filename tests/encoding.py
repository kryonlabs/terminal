"""Compare every character encoding with Xfce through real PTYs.

Each encoding decodes a sample from the child and encodes a paste for it. The
encodings are split over several private displays.
"""
import os
from pathlib import Path
import re
import runpy
import subprocess as sp
import sys
import tempfile
import time

SHARDS = 10
charsets = runpy.run_path('../../ziran/ziran/modules/text/tools/charsets.py')
names = re.findall(r'"([A-Z][A-Z0-9_]*-?[A-Z0-9-]*)"', Path('encodings.ts').read_text().split('= [', 1)[1]
                   .split('];', 1)[0])
# VTE has no converter for these. They are checked against iconv instead.
only_kryon = set(charsets['ICONV'])


def clean(char):
    """Skip marks that change their neighbors and spaces that Copy trims."""
    import unicodedata
    return unicodedata.category(char)[0] in 'LNSP' and unicodedata.bidirectional(char) != 'NSM'


def sample(name):
    """About 90 characters of a set and their bytes, in the order of the table."""
    if name == 'UTF-8':
        text = 'Aé€жя中文한글💩'
        return text, text.encode()
    if name in only_kryon:
        raw = bytes(range(0xa1, 0x100))
        text = sp.run(['iconv', '-c', '-f', name, '-t', 'UTF-8'], input=raw, capture_output=True).stdout.decode()
        text = ''.join(c for c in text if clean(c))
        return text, sp.check_output(['iconv', '-f', 'UTF-8', '-t', name], input=text.encode())
    icu = charsets['Converter'](name.removesuffix('-I'))
    wide = next((entry for entry in charsets['MULTI'] if entry[0] == name), None)
    if wide:
        _, _, lead, trails, prefixes = wide
        inputs = [prefix + bytes([first, trails[(first * 37) % len(trails)]])
                  for prefix in prefixes[:4] for first in range(lead, 0xff, 1 if len(prefixes) == 1 else 4)]
        if name == 'GB18030':
            inputs += [b'\x81\x30\x84\x36', b'\x83\x36\xc7\x38', b'\x94\x39\xda\x33']
    else:
        inputs = [bytes([byte]) for byte in range(0xa1, 0x100)]
    text, raw = '', b''
    for data in inputs:
        code = icu.decode(data)
        if code and not 0xe000 <= code < 0xf900 and clean(chr(code)) and icu.encode(code) == data:
            text, raw = text + chr(code), raw + data
    assert len(text) > 20, (name, text)
    return text, raw


def xdo(*args, pause=.12):
    sp.check_call(['xdotool', *args])
    time.sleep(pause)


def wait_for(read, accept, seconds=10):
    end = time.monotonic() + seconds
    while True:
        value = read()
        if accept(value) or time.monotonic() > end:
            return value
        time.sleep(.04)


def primary():
    return sp.run(['xclip', '-selection', 'primary', '-o', '-target', 'UTF8_STRING'],
                  capture_output=True, timeout=3).stdout.decode()


def clipboard(text):
    # xclip keeps serving the selection until the next owner replaces it.
    sp.run(['xclip', '-selection', 'clipboard'], input=text.encode(), check=True,
           stdout=sp.DEVNULL, stderr=sp.DEVNULL)
    wait_for(lambda: sp.run(['xclip', '-selection', 'clipboard', '-o', '-target', 'UTF8_STRING'],
                            capture_output=True, timeout=3).stdout, lambda value: value == text.encode())


def group_ended(group):
    try:
        os.killpg(group, 0)
    except ProcessLookupError:
        return True
    return False


def session(program, name):
    text, raw = sample(name)
    with tempfile.TemporaryDirectory() as home:
        env = dict(os.environ, HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home,
                   ZX_NAMESPACE_ROOT=home, SHELL='/bin/sh', LC_ALL='C.UTF-8')
        settings = Path(home, 'xfce4/xfconf/xfce-perchannel-xml/xfce4-terminal.xml')
        settings.parent.mkdir(parents=True)
        settings.write_text(
            '<?xml version="1.0" encoding="UTF-8"?>\n<channel name="xfce4-terminal" version="1.0">\n'
            f'  <property name="encoding" type="string" value="{name}"/>\n</channel>\n')
        Path(home, 'sample').write_bytes(b'[' + raw + b']')
        command = 'stty -a >mode; stty raw -echo; cat sample; cat >received'
        launch = ['dbus-run-session', '--', program] if program == 'xfce4-terminal' else [
            program, '--encoding', name]
        with sp.Popen([*launch, '--disable-server', '-T', 'Encoding', '--working-directory', home,
                       '-x', 'sh', '-c', command], env=env, stderr=sp.DEVNULL,
                      start_new_session=True) as app:
            try:
                win = sp.check_output(['timeout', '20', 'xdotool', 'search', '--sync', '--onlyvisible',
                                       '--name', '^Encoding$'], text=True).split()[0]
                time.sleep(.4)
                xdo('windowfocus', '--sync', win, pause=.3)

                def shown():
                    xdo('key', 'ctrl+shift+a')
                    return primary().replace('\n', '')

                screen = wait_for(shown, lambda value: value.startswith('[') and value.endswith(']'))
                received = Path(home, 'received')
                clipboard(text)
                xdo('key', 'ctrl+shift+v')
                sent = wait_for(received.read_bytes, lambda value: len(value) >= len(raw))
                # Klingon is in no set. The rest of its text must not be sent alone.
                if name not in ('UTF-8', 'GB18030'):
                    clipboard('A\uf8d0B')
                    xdo('key', 'ctrl+shift+v', pause=.25)
                    assert received.read_bytes() == sent, (program, name, received.read_bytes())
                erase = 'iutf8' in Path(home, 'mode').read_text().split()
                return screen, sent, erase
            finally:
                os.killpg(app.pid, 15)
                app.wait(timeout=5)
                # The next search must not find this window while its program ends.
                wait_for(lambda: group_ended(app.pid), bool)


def check(name):
    text, raw = sample(name)
    screen, sent, erase = session('build/terminal', name)
    assert screen == f'[{text}]', (name, screen, text)
    assert sent == raw, (name, sent, raw)
    assert erase == (name == 'UTF-8'), (name, 'iutf8', erase)
    if name not in only_kryon:
        reference = session('xfce4-terminal', name)
        assert reference == (screen, sent, erase), (name, reference, (screen, sent, erase))


if len(sys.argv) == 3:
    for name in names[int(sys.argv[2])::SHARDS]:
        check(name)
        print(name, 'iconv' if name in only_kryon else 'Xfce', flush=True)
else:
    assert len(names) == 46 and len(set(names)) == 46, names
    shards = [sp.Popen(['xvfb-run', '-a', sys.executable, __file__, '--shard', str(shard)],
                       stdout=sp.PIPE, stderr=sp.STDOUT, text=True) for shard in range(SHARDS)]
    results = [shard.communicate()[0] for shard in shards]
    failed = [result for shard, result in zip(shards, results) if shard.returncode]
    assert not failed, '\n'.join(failed)
    lines = ''.join(results).splitlines()
    assert sorted(line.split()[0] for line in lines) == sorted(names), lines
    print(f'{len(names)} encodings decode output and encode input,',
          sum(line.endswith('Xfce') for line in lines), 'of them identically to Xfce')
