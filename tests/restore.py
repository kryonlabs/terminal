"""Check desktop and rooted Taiji sessions sharing an XDG state directory."""
import os
from pathlib import Path
import subprocess as sp
import tempfile
import time


def keys(*names):
    for name in names:
        sp.check_call(['xdotool', 'key', '--delay', '30', name])
        time.sleep(.2)


def launch(rooted, expected, count, first=False):
    env = dict(os.environ, HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home,
               ZX_NAMESPACE_ROOT=home, SHELL='/bin/sh')
    if rooted:
        env.update(TAIJI_ROOT=root, TAIJI_DIRECTORY='/home', SHELL=shell,
                   ZX_NAMESPACE_ROOT=root, ZX_NAMESPACE_HOME='/home')
    with sp.Popen(['build/terminal', '--restore-session'], env=env) as app:
        try:
            win = sp.check_output(['timeout', '5', 'xdotool', 'search', '--sync',
                                   '--onlyvisible', '--name', '^' + expected + '$'],
                                  text=True).split()[0]
            sp.check_call(['xdotool', 'windowfocus', '--sync', win])
            time.sleep(.5)
            children = Path(f'/proc/{app.pid}/task/{app.pid}/children').read_text().split()
            assert len(children) == count, children
            folders = []
            for pid in children:
                assert os.path.samefile(f'/proc/{pid}/exe', env['SHELL'])
                if rooted:
                    values = Path(f'/proc/{pid}/environ').read_bytes().split(b'\0')
                    assert ('TAIJI_ROOT=' + root).encode() in values
                    folders.append(next(v.split(b'=', 1)[1] for v in values
                                        if v.startswith(b'TAIJI_DIRECTORY=')))
            if rooted:
                assert folders == ([b'/home'] if first else [b'/bin', b'/usr']), folders
            if first:
                sp.check_call(['xdotool', 'type', 'cd /bin'])
                keys('Return', 'ctrl+shift+t')
                children = Path(f'/proc/{app.pid}/task/{app.pid}/children').read_text().split()
                assert len(children) == 2, children
                values = Path(f'/proc/{children[-1]}/environ').read_bytes().split(b'\0')
                assert b'TAIJI_DIRECTORY=/bin' in values
                sp.check_call(['xdotool', 'type', 'cd /usr'])
                keys('Return', 'ctrl+shift+s', 't', 'w', 'o', 'Return')
                assert sp.check_output(['xdotool', 'getwindowname', win], text=True).strip() == 'two'
            keys('ctrl+shift+q')
            if first or count > 1:
                keys('ctrl+Return')
            assert app.wait(timeout=4) == 0
        finally:
            if app.poll() is None:
                app.terminate()
                app.wait(timeout=3)


base = Path('../../taijios/taiji').resolve()
shell = str(base / 'build/taiji')
root = str(base / 'root')
with tempfile.TemporaryDirectory() as home:
    state = Path(home, 'terminal/session')
    state.parent.mkdir()
    desktop = 'active=0\ntab\t' + home + '\t/bin/sh\tDesktop\t1\t\t0\n'
    other = 'taiji\t/another-root\ttab\t\t\tOther\t1\t\t0\n'
    state.write_text(desktop + other)
    launch(True, 'Terminal', 1, True)
    saved = state.read_text()
    assert desktop in saved and other in saved, saved
    assert saved.count('taiji\t' + root + '\ttab\t') == 2
    assert 'taiji\t' + root + '\ttab\t/bin\t\t' in saved, saved
    assert 'taiji\t' + root + '\ttab\t/usr\t\t' in saved, saved
    launch(False, 'Desktop', 1)
    launch(True, 'two', 2)
    assert other in state.read_text()
    print('Desktop and Taiji restore kept separate shells, live guest folders, tab selections and roots')
