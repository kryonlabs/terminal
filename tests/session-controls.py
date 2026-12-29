"""Exercise the portable session controller and native provider through real PTYs."""
from contextlib import contextmanager
import os
from pathlib import Path
import subprocess as sp
import tempfile
import termios
import time
from Xlib import display, X


def keys(*names):
    for name in names:
        sp.check_call(['xdotool', 'key', '--delay', '32', name])
        time.sleep(.14)


def wait_for(predicate):
    deadline = time.monotonic() + 5
    while time.monotonic() < deadline:
        if predicate():
            return
        time.sleep(.08)
    raise AssertionError(predicate)


@contextmanager
def start(*args, program='build/terminal'):
    with sp.Popen([program, '--disable-server', '--hide-menubar', '-T', 'Controls',
                   '--working-directory', str(home), *args]) as app:
        try:
            win = sp.check_output(['timeout', '5', 'xdotool', 'search', '--sync',
                                   '--onlyvisible', '--name', '^Controls$'], text=True).split()[0]
            sp.check_call(['xdotool', 'windowfocus', '--sync', win])
            time.sleep(.4)
            yield app, win
        finally:
            if app.poll() is None:
                app.terminate()
                app.wait(timeout=3)


def child(app):
    pid = Path(f'/proc/{app.pid}/task/{app.pid}/children').read_text().split()[0]
    return Path('/proc') / pid


def contents():
    keys('ctrl+shift+a', 'ctrl+shift+c')
    return sp.check_output(['timeout', '3', 'xclip', '-selection', 'clipboard', '-o'], text=True).strip()


with tempfile.TemporaryDirectory() as folder:
    home = Path(folder)
    os.environ.update(HOME=folder, XDG_CONFIG_HOME=folder, XDG_STATE_HOME=folder,
                      ZX_NAMESPACE_ROOT=folder, SHELL='/bin/sh', LC_ALL='C.UTF-8')
    config = home / 'terminal/config'
    config.parent.mkdir()
    config.write_text('shortcut_reset=F6\nshortcut_reset_clear=F7\nshortcut_relaunch=F8\nshortcut_signal=F9\n')
    for program in ('xfce4-terminal', 'build/terminal'):
        with start('-H', '-e', '''python3 -c 'import sys;open("args","w").write(repr(sys.argv[1:]))' "two words" '$HOME' '>' out''', program=program):
            assert (home / 'args').read_text() == "['two words', '$HOME', '>', 'out']"
            (home / 'args').unlink()
            print(program, 'literal command arguments passed', flush=True)

    with start('--login-shell=true') as (app, win):
        assert (child(app) / 'cmdline').read_bytes().split(b'\0')[0] == b'-sh'
        keys('ctrl+shift+q')
        assert app.wait(timeout=3) == 0
    print('Login shell and immediate close of idle shell passed', flush=True)

    with start('-H', '-x', 'sh', '-c', 'echo launched; echo run >>runs; exit 7') as (app, win):
        assert contents() == 'launched'
        keys('F8')
        wait_for(lambda: (home / 'runs').read_text() == 'run\nrun\n')
        assert contents() == 'launched\nlaunched'
        print('Held command relaunched once with previous output intact', flush=True)

    with start('-x', 'sh', '-c', 'stty raw -echo; printf "old\\r\\n\\033[?1h"; cat >keys') as (app, win):
        pid = child(app)
        keys('Up', 'F6', 'Up')
        assert (home / 'keys').read_bytes() == b'\x1bOA\x1b[A', (home / 'keys').read_bytes()
        assert contents() == 'old'
        keys('F7')
        assert contents() == ''
        assert child(app) == pid
        keys('ctrl+shift+w', 'Escape', 'z')
        assert (home / 'keys').read_bytes().endswith(b'z')
        keys('F9', 't', 'e', 'r', 'm', 'Return')
        assert app.wait(timeout=4) == 0
        print('Soft reset, reset and clear, close cancellation and foreground group TERM passed', flush=True)

    palette = ','.join(['#123456'] * 16)
    for side in ['left', 'right', 'hidden']:
        with start('--scrollbar', side, '--palette', palette, '--font', 'monospace 15',
                   '--geometry', '71x19', '-x', 'sh', '-c', 'printf "\\033[41m    \\033[0m"; sleep 20') as (app, win):
            with (child(app) / 'fd/0').open('rb', buffering=0) as pty:
                assert termios.tcgetwinsize(pty) == (19, 71), termios.tcgetwinsize(pty)
            d = display.Display()
            try:
                window = d.create_resource_object('window', int(win))
                width = window.get_geometry().width
                def pixel(x):
                    return window.get_image(x, 9, 1, 1, X.ZPixmap, 0xffffffff).data[:3]
                assert pixel(22) == b'\x56\x34\x12', (side, pixel(22))
                assert (pixel(5) == b'\x88' * 3) == (side == 'left'), (side, pixel(5))
                assert (pixel(width - 5) == b'\x88' * 3) == (side == 'right')
            finally:
                d.close()
            keys('ctrl+shift+q', 'ctrl+Return')
            assert app.wait(timeout=3) == 0
    print('Palette, left/right/hidden scrollbar, measured geometry and close confirmation passed')
