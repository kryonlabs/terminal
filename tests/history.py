"""Read the actual top row through each terminal's word selection and clipboard."""
import os
from pathlib import Path
import subprocess as sp
import tempfile
import termios
import time


def xdo(*args):
    sp.check_call(['xdotool', *args])
    time.sleep(.18)


def top(key):
    xdo('key', key)
    xdo('mousemove', '--window', win, '1', '12', 'mousedown', '1',
        'sleep', '.08', 'mousemove', '--window', win, '100', '12', 'sleep', '.08',
        'mouseup', '1')
    xdo('key', 'ctrl+shift+c')
    text = sp.check_output(['timeout', '3', 'xclip', '-selection', 'clipboard', '-o'],
                           text=True).strip()
    assert text.startswith('row'), (key, text)
    print(program, key, text, flush=True)
    return int(text[3:])


with tempfile.TemporaryDirectory() as home:
    os.environ.update(HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home,
                      ZX_NAMESPACE_ROOT=home, SHELL='/bin/sh')
    Path(home, 'lines').write_text(''.join(f'row{i:03d}\n' for i in range(150)))
    for program, options in [('xfce4-terminal', []), ('build/terminal', []),
                             ('build/terminal', ['--scroll-on-keystroke=false'])]:
        with sp.Popen([program, '--disable-server', '--hide-menubar', *options,
                       '-T', 'History', '--working-directory', home, '-x', 'sh', '-c',
                       'cat lines; stty raw -echo; cat >received']) as app:
            try:
                win = sp.check_output(['timeout', '5', 'xdotool', 'search', '--sync',
                                       '--onlyvisible', '--name', '^History$'], text=True).split()[0]
                xdo('windowfocus', '--sync', win)
                time.sleep(.5)
                assert top('shift+Home') == 0
                assert top('shift+Down') == 1
                bottom = top('shift+End')
                assert 90 < bottom < 150, bottom
                xdo('key', 'shift+Home')
                assert top('x') == (0 if options else bottom)
                assert Path(home, 'received').read_bytes() == b'x'
                if program == 'build/terminal' and not options:
                    child = Path(f'/proc/{app.pid}/task/{app.pid}/children').read_text().split()[0]
                    with open(f'/proc/{child}/fd/0', 'rb', buffering=0) as pty:
                        initial = termios.tcgetwinsize(pty)
                        xdo('key', 'ctrl+equal', 'ctrl+equal', 'ctrl+equal')
                        zoomed = termios.tcgetwinsize(pty)
                        xdo('key', 'ctrl+0')
                        reset = termios.tcgetwinsize(pty)
                        for button, expected in [('4', zoomed), ('5', initial)]:
                            xdo('keydown', 'ctrl', 'keydown', 'shift', 'click', '--repeat', '3',
                                '--delay', '120', button, 'keyup', 'shift', 'keyup', 'ctrl')
                            assert termios.tcgetwinsize(pty) == expected, (button, termios.tcgetwinsize(pty), expected)
                        print('PTY sizes', initial, zoomed, reset)
                        assert zoomed[0] < initial[0] and reset == initial
            finally:
                app.terminate()
                app.wait(timeout=3)
