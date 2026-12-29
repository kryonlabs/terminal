"""Verify HTML, UTF-8 and PRIMARY transfers with independent X11 clients."""
from html.parser import HTMLParser
import os
from pathlib import Path
import subprocess as sp
import tempfile
import time


class Fragment(HTMLParser):
    def __init__(self):
        super().__init__()
        self.text = ''

    def handle_data(self, data):
        self.text += data


def read(selection, target='UTF8_STRING'):
    data = sp.check_output(['xclip', '-selection', selection, '-target', target, '-o'], timeout=3)
    return data.decode('utf-16' if data.startswith((b'\xff\xfe', b'\xfe\xff')) else 'utf-8')


def keys(*names):
    for key in names:
        sp.check_call(['xdotool', 'key', key])
        time.sleep(.23)


def check(program):
    text = 'Rich<&>界'
    command = r"stty raw -echo; printf '\033[1;3;4;38;2;18;52;86m" + text + r"\033[0m'; cat >received"
    with sp.Popen([program, '--disable-server', '--show-menubar', '-T', 'Styled',
                   '--working-directory', home, '-x', 'sh', '-c', command]) as app:
        try:
            win = sp.check_output(['xdotool', 'search', '--sync', '--onlyvisible', '--name',
                                   '^Styled$'], text=True, timeout=6).split()[0]
            sp.check_call(['xdotool', 'windowfocus', '--sync', win])
            time.sleep(.6)
            keys('ctrl+shift+a')
            assert read('primary').rstrip('\n') == text
            if program == 'xfce4-terminal':
                keys('alt+e', 'h')
            else:
                keys('alt+e', 'Down', 'Return')
            targets = read('clipboard', 'TARGETS')
            assert 'text/html' in targets and 'UTF8_STRING' in targets, targets
            plain = read('clipboard')
            html = read('clipboard', 'text/html')
            parser = Fragment()
            parser.feed(html)
            assert parser.text.rstrip('\n') == text and plain == html, (plain[:400], html[:400])
            assert '#123456' in html and '&lt;&amp;&gt;' in html, html[:400]
            assert '<b>' in html or 'font-weight:bold' in html, html[:400]
            print(program, 'published HTML and its UTF-8 source', flush=True)
            keys('ctrl+shift+c')
            assert read('clipboard').rstrip('\n') == text
            if program != 'xfce4-terminal':
                with sp.Popen(['xclip', '-selection', 'primary', '-quiet'], stdin=sp.PIPE) as other:
                    try:
                        other.stdin.write(b'from-primary')
                        other.stdin.close()
                        time.sleep(.2)
                        keys('ctrl+shift+c')
                        assert 'text/html' not in read('clipboard', 'TARGETS')
                        assert read('primary') == 'from-primary'
                        keys('ctrl+shift+j')
                        assert Path(home, 'received').read_bytes() == b'from-primary'
                        print('External PRIMARY survived Copy and reached the PTY')
                    finally:
                        other.terminate()
                        other.wait(timeout=3)
        finally:
            app.terminate()
            app.wait(timeout=3)


with tempfile.TemporaryDirectory() as home:
    os.environ.update(HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home,
                      ZX_NAMESPACE_ROOT=home, LC_ALL='C.UTF-8', SHELL='/bin/sh')
    Path(home, 'terminal').mkdir()
    Path(home, 'terminal/config').write_text('shortcut_primary=Ctrl+Shift+J\n')
    for program in ['xfce4-terminal', 'build/terminal']:
        check(program)
