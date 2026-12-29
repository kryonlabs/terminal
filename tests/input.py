"""Exercise terminal input with real PTYs and an isolated clipboard."""
import os
from pathlib import Path
import subprocess as sp
import tempfile
import time


def keys(*names):
    for name in names:
        sp.check_call(['xdotool', 'key', '--delay', '40', name])
        time.sleep(.15)


def title(expected):
    actual = sp.check_output(['xdotool', 'getwindowname', win], text=True).strip()
    assert actual == expected, (expected, actual)


with tempfile.TemporaryDirectory() as home:
    os.environ.update(HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home,
                      ZX_NAMESPACE_ROOT=home, SHELL='/bin/sh')
    output = Path(home) / 'input'
    with sp.Popen(['build/terminal', '-T', 'Input', '--working-directory', home,
                   '-x', 'sh', '-c', 'cat > input']) as app:
        try:
            win = sp.check_output(['timeout', '5', 'xdotool', 'search', '--sync',
                                   '--onlyvisible', '--name', '^Input$'], text=True).split()[0]
            sp.check_call(['xdotool', 'windowfocus', '--sync', win])
            keys('alt+t', 'Return')
            title('Input [Read-Only]')
            keys('a', 'Return')
            assert output.read_bytes() == b''
            keys('alt+t', 'Return')
            title('Input')
            with sp.Popen(['xclip', '-selection', 'clipboard', '-quiet'], stdin=sp.PIPE) as clip:
                try:
                    clip.stdin.write(b'first\nsecond\n')
                    clip.stdin.close()
                    keys('ctrl+shift+v', 'Escape')
                    assert output.read_bytes() == b''
                    keys('ctrl+shift+v')
                    keys('ctrl+Return')
                    assert output.read_bytes() == b'first\nsecond\n', output.read_bytes()
                finally:
                    clip.terminate()
                    clip.wait(timeout=3)
            keys('ctrl+shift+s', 'ctrl+a', 'x', 'Return')
            title('x')
            keys('ctrl+shift+t')
            sp.check_call(['xdotool', 'mousemove', '--window', win, '15', '43',
                           'click', '--repeat', '2', '--delay', '110', '1'])
            time.sleep(.3)
            keys('ctrl+a', 'y', 'Return')
            title('y')
            keys('ctrl+shift+q', 'Escape')
            title('y')
            keys('ctrl+shift+q', 'ctrl+Return')
            assert app.wait(timeout=4) == 0
        finally:
            if app.poll() is None:
                app.terminate()
                app.wait(timeout=3)
