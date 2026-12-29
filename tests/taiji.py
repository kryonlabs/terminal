"""Check Taiji's PTY launch contract on a private X display."""
import os
from pathlib import Path
import subprocess as sp
import tempfile
import time

base = Path('../../taijios/taiji').resolve()
shell = str(base / 'build/taiji')
root = str(base / 'root')
with tempfile.TemporaryDirectory() as home:
    env = dict(os.environ, HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home,
               SHELL=shell, TAIJI_ROOT=root, TAIJI_DIRECTORY='/home',
               ZX_NAMESPACE_ROOT=root, ZX_NAMESPACE_HOME='/home')
    with sp.Popen(['build/terminal', '--title', 'Taiji', '--shell', shell,
                   '--command='], env=env) as app:
        try:
            win = sp.check_output(['timeout', '5', 'xdotool', 'search', '--sync',
                                   '--onlyvisible', '--name', '^Taiji$'], text=True).split()[0]
            sp.check_call(['xdotool', 'windowfocus', '--sync', win, 'key', 'ctrl+shift+t'])
            time.sleep(.7)
            children = Path(f'/proc/{app.pid}/task/{app.pid}/children').read_text().split()
            sessions = [Path('/proc') / pid for pid in children
                        if os.readlink(f'/proc/{pid}/exe') == shell]
            assert len(sessions) == 2, sessions
            for session in sessions:
                values = (session / 'environ').read_bytes().split(b'\0')
                for key in ('TAIJI_ROOT', 'TAIJI_DIRECTORY', 'SHELL'):
                    assert f'{key}={env[key]}'.encode() in values, key
                assert os.readlink(session / 'fd/0').startswith('/dev/pts/')
            print('Both PTYs run Taiji with the selected root and /home')
            sp.check_call(['xdotool', 'key', 'ctrl+shift+q'])
            time.sleep(.25)
            sp.check_call(['xdotool', 'key', 'ctrl+Return'])
            assert app.wait(timeout=4) == 0
        finally:
            if app.poll() is None:
                app.terminate()
                app.wait(timeout=3)

    env['PATH'] = str(base / 'build') + os.pathsep + env['PATH']
    with open('build/terminal.zx', 'rb') as image:
        fd = image.fileno()
        with sp.Popen([str(base / 'build/ziran-run'), f'/proc/self/fd/{fd}', '--title',
                       'Taiji', '--shell', shell, '--command='], env=env,
                      pass_fds=(fd,), start_new_session=True) as runner:
            try:
                win = sp.check_output(['timeout', '5', 'xdotool', 'search', '--sync',
                                       '--onlyvisible', '--name', '^Taiji$'], text=True).split()[0]
                sp.check_call(['xdotool', 'windowfocus', '--sync', win])
                time.sleep(.4)
                sp.check_call(['xdotool', 'type', '--delay', '25', 'echo TaijiFIRST TaijiSECOND'])
                sp.check_call(['xdotool', 'key', 'ctrl+shift+f'])
                time.sleep(.25)
                sp.check_call(['xdotool', 'type', '--delay', '30', 'taiji[a-z]+'])
                for key in ('alt+r', 'Return', 'alt+p', 'Escape', 'ctrl+shift+c'):
                    sp.check_call(['xdotool', 'key', key])
                    time.sleep(.2)
                match = sp.check_output(['timeout', '3', 'xclip', '-selection', 'clipboard', '-o'],
                                        text=True)
                assert match == 'TaijiFIRST', match
                print('Taiji runner selected the previous regex match on the same shell line')
                sp.check_call(['xdotool', 'key', 'ctrl+shift+n'])
                time.sleep(1)
                windows = sp.check_output(['xdotool', 'search', '--onlyvisible', '--name',
                                           '^Taiji$'], text=True).split()
                assert len(windows) == 2, windows
                print('Taiji descriptor launch and Ctrl+Shift+N passed')
                for window in windows:
                    sp.check_call(['xdotool', 'windowfocus', '--sync', window, 'key', 'ctrl+shift+q'])
                assert runner.wait(timeout=4) == 0
            finally:
                if runner.poll() is None:
                    runner.terminate()
                    runner.wait(timeout=3)
