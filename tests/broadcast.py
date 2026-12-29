"""Observe exact PTY input for Xfce's Copy Input To All Tabs."""
from pathlib import Path
import os
import subprocess as sp
import tempfile
import time


def keys(*names):
    for name in names:
        sp.check_call(['xdotool', 'key', '--delay', '45', name])
        time.sleep(.15)


def run(program):
    with tempfile.TemporaryDirectory() as home:
        env = dict(os.environ, HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home,
                   ZX_NAMESPACE_ROOT=home, SHELL='/bin/sh')
        args = [program, '--disable-server']
        for name in ['Alpha', 'Beta']:
            if name == 'Beta':
                args.append('--tab')
            args.extend(['-T', name, '--working-directory', home, '-e',
                         f"sh -c 'stty raw -echo && printf \"\\033[?2004h\" && cat > {name}'"])
        with sp.Popen(args, env=env) as app:
            try:
                win = sp.check_output(['timeout', '5', 'xdotool', 'search', '--sync',
                                       '--onlyvisible', '--name', '^Beta$'], text=True).split()[0]
                sp.check_call(['xdotool', 'windowfocus', '--sync', win])
                time.sleep(.45)
                def received():
                    return [(Path(home) / name).read_bytes() for name in ['Alpha', 'Beta']]

                def open_entry():
                    if program == 'xfce4-terminal':
                        keys('alt+e', 'i', 'Return')
                    else:
                        keys('alt+e', 'Down', 'Down', 'Down', 'Down', 'Return')

                open_entry()
                keys('space', 'x', 'y', 'space', 'Return')
                assert received() == [b' xy '] * 2, received()
                keys('ctrl+a', 'shift+f', '1', 'Return', 'Escape', 'z')
                expected = [b' xy F1', b' xy F1z']
                assert received() == expected, received()
                print(program, received(), flush=True)
                if program == 'build/terminal':
                    keys('alt+t', 'Return')
                    open_entry()
                    keys('p', 'Return', 'Escape')
                    assert received() == [expected[0] + b'p', expected[1]], received()
                    print('Read-only PTY received no broadcast input')
            finally:
                app.terminate()
                app.wait(timeout=3)


run('xfce4-terminal')
run('build/terminal')
