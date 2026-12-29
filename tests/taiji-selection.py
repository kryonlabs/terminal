"""Use Taiji's runner to exercise the shared view with the real guest shell."""
from html.parser import HTMLParser
import os
from pathlib import Path
import subprocess as sp
import sys
import tempfile
import time


class Fragment(HTMLParser):
    text = ''

    def handle_data(self, data):
        self.text += data


def keys(*names):
    for key in names:
        sp.check_call(['xdotool', 'key', key])
        time.sleep(.25)


def clip(selection, target='UTF8_STRING'):
    return sp.check_output(['xclip', '-selection', selection, '-target', target, '-o'],
                           text=True, timeout=3)


def check(win, colors):
    sp.check_call(['xdotool', 'windowfocus', '--sync', win])
    time.sleep(.45)
    # The echo output places the match across the 80-column right margin.
    command = 'echo ' + 'x' * 74 + ' TaijiWrapped'
    sp.check_call(['xdotool', 'type', '--delay', '18', command])
    keys('Return', 'ctrl+shift+f')
    sp.check_call(['xdotool', 'type', '--delay', '28', 'taijiwrapped'])
    keys('Return', 'Escape')
    assert clip('primary') == 'TaijiWrapped', clip('primary')
    if sys.argv[1] == '--session':
        # Rill reserves Alt+E for Explorer. Open Edit on the private display.
        sp.check_call(['xdotool', 'mousemove', '--window', win, '58', '12', 'click', '1'])
        time.sleep(.25)
        keys('Down', 'Return')
    else:
        keys('alt+e', 'Down', 'Return')
    offered = sp.run(['xclip', '-selection', 'clipboard', '-target', 'TARGETS', '-o'],
                     capture_output=True, text=True, timeout=3)
    if 'text/html' not in offered.stdout:
        focus = sp.check_output(['xdotool', 'getwindowfocus', 'getwindowname'], text=True)
        tree = sp.check_output(['xwininfo', '-root', '-tree'], text=True)
        raise AssertionError((offered, focus, tree[:800]))
    html = clip('clipboard', 'text/html')
    parser = Fragment()
    parser.feed(html)
    assert parser.text == 'TaijiWrapped' and html.count('<span') >= 2, html
    if colors:
        assert '#8b0000' in html and '#add8e6' in html, html
    assert clip('clipboard') == html
    keys('ctrl+shift+c')
    assert clip('clipboard') == 'TaijiWrapped'
    print(sys.argv[1], 'Taiji wrapped Find, PRIMARY, HTML and plain copy passed')


base = Path('../../taijios/taiji').resolve()
shell = str(base / 'build/taiji')
root = str(base / 'root')
if sys.argv[1] == '--session':
    # Use the same disposable installation and session entry as Taiji tests/session.
    with tempfile.TemporaryDirectory() as home:
        sp.run(['python3', '-B', 'tools/image.py', '--install', home], cwd=base, check=True)
        env = dict(os.environ, HOME=home, PATH=home + '/bin' + os.pathsep + os.environ['PATH'])
        with sp.Popen(['taiji', '--session'], env=env) as manager:
            try:
                win = sp.check_output(['xdotool', 'search', '--sync', '--onlyvisible', '--class',
                                       'org.taijios.Terminal'], text=True, timeout=15).split()[0]
                check(win, False)
            finally:
                manager.terminate()
                manager.wait(timeout=6)
    sys.exit(0)

with tempfile.TemporaryDirectory() as home, open(sys.argv[1], 'rb') as image:
    env = dict(os.environ, HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home,
               SHELL=shell, TAIJI_ROOT=root, TAIJI_DIRECTORY='/home',
               ZX_NAMESPACE_ROOT=root, ZX_NAMESPACE_HOME='/home',
               PATH=str(base / 'build') + os.pathsep + os.environ['PATH'])
    fd = image.fileno()
    with sp.Popen([str(base / 'build/ziran-run'), f'/proc/self/fd/{fd}', '--title', 'Wrapped',
                   '--geometry=80x24', '--color-text=red4', '--color-bg=Light Blue',
                   '--shell', shell, '--command='], env=env, pass_fds=(fd,)) as runner:
        try:
            win = sp.check_output(['xdotool', 'search', '--sync', '--onlyvisible', '--name',
                                   '^Wrapped$'], text=True, timeout=7).split()[0]
            check(win, True)
            keys('ctrl+shift+q')
            assert runner.wait(timeout=4) == 0
        finally:
            if runner.poll() is None:
                runner.terminate()
                runner.wait(timeout=3)
