"""Pick encodings in the dialog and Preferences, then read the PTY bytes.

Run without arguments for the native app, or with a ZX image for Taiji's runner
and guest shell.
"""
import os
from pathlib import Path
import subprocess as sp
import sys
import tempfile
import time


def keys(*names):
    for name in names:
        sp.check_call(['xdotool', 'key', '--delay', '30', name])
        time.sleep(.15)


def text(value):
    sp.check_call(['xdotool', 'type', '--delay', '25', value])
    time.sleep(.2)


def paste(value):
    sp.run(['xclip', '-selection', 'clipboard'], input=value.encode(), check=True,
           stdout=sp.DEVNULL, stderr=sp.DEVNULL)
    keys('ctrl+shift+v')


def wait_for(read, expected):
    end = time.monotonic() + 4
    while (value := read()) != expected and time.monotonic() < end:
        time.sleep(.05)
    assert value == expected, (value, expected)


def choose(name):
    # The filter is focused, and Enter takes the first match.
    keys('alt+t', *['Down'] * 4, 'Return')
    text(name)
    keys('Return')


def window(title):
    win = sp.check_output(['timeout', '7', 'xdotool', 'search', '--sync', '--onlyvisible', '--name',
                           f'^{title}$'], text=True).split()[0]
    sp.check_call(['xdotool', 'windowfocus', '--sync', win])
    time.sleep(.5)


def running(command, title, **options):
    app = sp.Popen(command, **options)
    window(title)
    return app


def finish(app):
    app.terminate()
    app.wait(timeout=4)


def native(home):
    received = Path(home, 'received')
    config = Path(home, 'terminal/config')
    state = Path(home, 'terminal/session')
    child = ['--working-directory', home, '-x', 'sh', '-c', 'stty raw -echo; cat >received']
    with running(['build/terminal', '-T', 'Bytes', *child], 'Bytes') as app:
        try:
            choose('koi8-r')
            paste('Привет')
            wait_for(received.read_bytes, sent := 'Привет'.encode('koi8-r'))
            keys('Cyrillic_zhe')
            wait_for(received.read_bytes, sent := sent + 'ж'.encode('koi8-r'))
            # Neither a paste nor a key may send part of its text.
            paste('да界')
            keys('eacute')
            paste('!')
            wait_for(received.read_bytes, sent := sent + b'!')
            choose('japanese')
            paste('表示')
            wait_for(received.read_bytes, sent := sent + '表示'.encode('shift_jis'))
            choose('utf-8')
            paste('Привет界')
            wait_for(received.read_bytes, sent + 'Привет界'.encode())
        finally:
            finish(app)

    # A new default applies to open tabs, except one with its own encoding.
    received.unlink()
    shell = Path(home, 'shell')
    shell.write_text('#!/bin/sh\nstty raw -echo\nexec cat >"received$$"\n')
    shell.chmod(0o755)
    env = dict(os.environ, SHELL=str(shell))
    # Command-line titles and folders turn off session saving.
    config.parent.mkdir(exist_ok=True)
    config.write_text('restore_session=true\nconfirm_close=false\ninitial_title=Tabs\n')
    with running(['build/terminal'], 'Tabs', env=env) as app:
        try:
            choose('windows-1251')
            keys('ctrl+shift+t', 'alt+e', 'End', 'Return')
            text('default character')
            keys('Return')
            text('koi8-r')
            keys('Return', 'Escape')
            wait_for(lambda: 'encoding=KOI8-R' in config.read_text().splitlines(), True)
            paste('ж')
            keys('alt+1')
            paste('ж')
            wait_for(lambda: sorted(p.read_bytes() for p in Path(home).glob('received*')),
                     [b'\xd6', b'\xe6'])
            # Reopening a tab keeps its choice.
            keys('ctrl+shift+w', 'ctrl+shift+d')
            time.sleep(.4)
            paste('ж')
            wait_for(lambda: sorted(p.read_bytes() for p in Path(home).glob('received*')),
                     [b'\xd6', b'\xe6', b'\xe6'])
            keys('ctrl+shift+q')
            assert app.wait(timeout=4) == 0
        finally:
            if app.poll() is None:
                finish(app)
    saved = [line.split('\t') for line in state.read_text().splitlines() if line.startswith('tab\t')]
    assert [line[8] if len(line) > 8 else '' for line in saved] == ['WINDOWS-1251', ''], saved
    for path in Path(home).glob('received*'):
        path.unlink()
    with running(['build/terminal'], 'Tabs', env=env) as app:
        try:
            paste('ж')
            wait_for(lambda: sorted(p.read_bytes() for p in Path(home).glob('received*')), [b'', b'\xe6'])
        finally:
            finish(app)
    print('Kryon encoding dialog, default, reopened tab and restored tab sent the selected bytes')


def taiji(image, home):
    base = Path('../../taijios/taiji').resolve()
    shell, root = str(base / 'build/taiji'), Path(home, 'root')
    (root / 'home').mkdir(parents=True)
    (root / 'home/legacy.txt').write_bytes('Старый файл\n'.encode('koi8-r'))
    env = dict(os.environ, SHELL=shell, TAIJI_ROOT=str(root), TAIJI_DIRECTORY='/home',
               ZX_NAMESPACE_ROOT=str(root), ZX_NAMESPACE_HOME='/home',
               PATH=str(base / 'build') + os.pathsep + os.environ['PATH'])

    def screen():
        keys('ctrl+shift+a')
        return sp.run(['xclip', '-selection', 'primary', '-o', '-target', 'UTF8_STRING'],
                      capture_output=True, timeout=3).stdout.decode()

    with open(image, 'rb') as file:
        fd = file.fileno()
        with running([str(base / 'build/ziran-run'), f'/proc/self/fd/{fd}', '--title', 'Guest',
                      '--shell', shell, '--command='], 'Guest', env=env, pass_fds=(fd,)) as app:
            try:
                choose('koi8-r')
                for command in ['write заметка.txt Ёлка', 'cat заметка.txt', 'cat legacy.txt', 'ls']:
                    paste(command)
                    keys('Return')
                shown = screen().splitlines()
                for line in ['/home$ cat заметка.txt', 'Ёлка', 'Старый файл', 'заметка.txt']:
                    assert line in shown, (line, shown)
                assert (root / 'home/заметка.txt').read_text().strip() == 'Ёлка'
                paste('echo 界')
                choose('utf-8')
                paste('echo 界é')
                keys('Return')
                shown = screen().splitlines()
                assert '/home$ echo 界é' in shown and '界é' in shown, shown
            finally:
                finish(app)
    print(image, 'typed, printed and saved text in Taiji with KOI8-R, then UTF-8')


with tempfile.TemporaryDirectory() as directory:
    os.environ.update(HOME=directory, XDG_CONFIG_HOME=directory, XDG_STATE_HOME=directory,
                      ZX_NAMESPACE_ROOT=directory, SHELL='/bin/sh', LC_ALL='C.UTF-8')
    if len(sys.argv) > 1:
        taiji(sys.argv[1], directory)
    else:
        native(directory)
