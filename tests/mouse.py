"""Observe PTY input and geometry during menu and mouse actions."""
import os
from pathlib import Path
import subprocess as sp
import tempfile
import termios
import time


def xdo(*args):
    sp.check_call(['xdotool', *args])
    time.sleep(.25)


def check(action):
    with sp.Popen(['build/terminal', '--hide-menubar', '--right-click-action', action,
                   '-T', 'Mouse', '--working-directory', home, '-x', 'sh', '-c',
                   'stty raw -echo; printf selected; cat >received']) as app:
        try:
            win = sp.check_output(['timeout', '5', 'xdotool', 'search', '--sync',
                                   '--onlyvisible', '--name', '^Mouse$'], text=True).split()[0]
            xdo('windowfocus', '--sync', win)
            child = Path(f'/proc/{app.pid}/task/{app.pid}/children').read_text().split()[0]
            with open(f'/proc/{child}/fd/0', 'rb', buffering=0) as pty:
                rows = termios.tcgetwinsize(pty)[0]
                xdo('key', 'F10')
                assert termios.tcgetwinsize(pty)[0] < rows
                xdo('key', 'Escape')
                assert termios.tcgetwinsize(pty)[0] == rows
            xdo('mousemove', '--window', win, '4', '11', 'mousedown', '1',
                'sleep', '.1', 'mousemove', '--window', win, '110', '11',
                'sleep', '.1', 'mouseup', '1')
            xdo('mousemove', '--window', win, '160', '75', 'click', '3')
            if action == 'menu':
                xdo('key', 'Escape')
            actual = Path(home, 'received').read_bytes()
            expected = {'menu': b'', 'selection': b'selected', 'clipboard': b'clipboard'}
            assert actual == expected[action], (action, actual)
            xdo('key', 'alt+t', 'Return')
            xdo('click', '3')
            assert Path(home, 'received').read_bytes() == actual
            if action == 'menu':
                xdo('key', 'Escape')
            xdo('key', 'ctrl+shift+t')
            xdo('mousemove', '--window', win, '28', '13', 'click', '3')
            xdo('key', 'Return')
            xdo('key', 'ctrl+a', 'r', 'Return')
            assert sp.check_output(['xdotool', 'getwindowname', win], text=True).strip() == 'r [Read-Only]'
            print(action, actual, 'F10 and tab context menu passed', flush=True)
        finally:
            if app.poll() is None:
                app.terminate()
                app.wait(timeout=3)


with tempfile.TemporaryDirectory() as home:
    os.environ.update(HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home,
                      ZX_NAMESPACE_ROOT=home, SHELL='/bin/sh')
    with sp.Popen(['xclip', '-selection', 'clipboard', '-quiet'], stdin=sp.PIPE) as clip:
        try:
            clip.stdin.write(b'clipboard')
            clip.stdin.close()
            for action in ('menu', 'clipboard', 'selection'):
                check(action)
        finally:
            clip.terminate()
            clip.wait(timeout=3)
