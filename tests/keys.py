"""Compare PTY bytes from interactive keys, cursor mode and clipboard paste."""
import os
from pathlib import Path
import subprocess as sp
import tempfile
import time


def read_keys(program, application):
    with tempfile.TemporaryDirectory() as home:
        env = dict(os.environ, HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home,
                   ZX_NAMESPACE_ROOT=home, SHELL='/bin/sh', LC_ALL='C.UTF-8')
        enable = r'printf "\033[?1h\033[?2004h"; ' if application else ''
        command = 'stty raw -echo; ' + enable + 'cat >received'
        with sp.Popen([program, '--disable-server', '-T', 'Raw', '--working-directory', home,
                       '-x', 'sh', '-c', command], env=env) as app:
            try:
                win = sp.check_output(['timeout', '5', 'xdotool', 'search', '--sync',
                                       '--onlyvisible', '--name', '^Raw$'], text=True).split()[0]
                sp.check_call(['xdotool', 'windowfocus', '--sync', win])
                time.sleep(.5)
                sp.check_call(['xdotool', 'key', '--delay', '60', 'Up', 'Down', 'Left', 'Right',
                               'Home', 'End', 'BackSpace', 'Delete', 'Insert', 'Page_Up',
                               'Page_Down', 'Tab', 'shift+Tab', 'ctrl+c', 'ctrl+d', 'alt+b',
                               'ctrl+Left', 'ctrl+Right', 'F2', 'F5', 'F12', 'ctrl+shift+v'])
                time.sleep(.35)
                data = Path(home, 'received').read_bytes()
                print(program, 'application' if application else 'normal', data, flush=True)
                return data
            finally:
                app.terminate()
                app.wait(timeout=3)


text = 'copy café'.encode()
with sp.Popen(['xclip', '-selection', 'clipboard', '-quiet'], stdin=sp.PIPE) as clip:
    try:
        clip.stdin.write(text)
        clip.stdin.close()
        for mode in [False, True]:
            xfce = read_keys('xfce4-terminal', mode)
            actual = read_keys('build/terminal', mode)
            assert xfce.startswith(b'\x1bOA' if mode else b'\x1b[A'), xfce
            assert xfce.endswith(b'\x1b[200~' + text + b'\x1b[201~' if mode else text), xfce
            assert actual == xfce, (mode, actual, xfce)
    finally:
        clip.terminate()
        clip.wait(timeout=3)
