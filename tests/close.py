"""Deliver real WM_DELETE_WINDOW requests on a private X server."""
import os
from pathlib import Path
import subprocess as sp
import tempfile
import time
from Xlib import display, protocol


def keys(*names):
    for name in names:
        sp.check_call(['xdotool', 'key', '--delay', '40', name])
        time.sleep(.25)


def focus(title):
    win = sp.check_output(['timeout', '4', 'xdotool', 'search', '--sync', '--onlyvisible',
                           '--name', '^' + title + '$'], text=True).split()[0]
    sp.check_call(['xdotool', 'windowfocus', '--sync', win])
    time.sleep(.2)
    return win


def wm_close(win):
    x = display.Display()
    try:
        w = x.create_resource_object('window', int(win))
        w.send_event(protocol.event.ClientMessage(window=w,
                    client_type=x.intern_atom('WM_PROTOCOLS'),
                    data=(32, [x.intern_atom('WM_DELETE_WINDOW'), 0, 0, 0, 0])))
        x.sync()
    finally:
        x.close()
    time.sleep(.4)


def check(program, opt_out=False):
    xfce = program == 'xfce4-terminal'
    args = [program, '--disable-server', '-T', 'First', '--tab', '-T', 'Last']
    if xfce:
        args = ['dbus-run-session', '--', *args]
    with sp.Popen(args) as app:
        try:
            win = focus('Last')
            wm_close(win)
            if not opt_out:
                if xfce:
                    focus('Warning')
                keys('Escape')
                assert app.poll() is None
                focus('Last')
                keys('alt+1')
                focus('First')
                keys('ctrl+shift+q')
                if xfce:
                    focus('Warning')
                keys('alt+a')
                focus('Last')
                keys('ctrl+shift+t')
                focus('Terminal')
                wm_close(win)
                if xfce:
                    focus('Warning')
                keys('alt+w')
            assert app.wait(timeout=3) == 0
            print(program, 'direct close' if opt_out else 'cancel, close active only, close window')
        finally:
            if app.poll() is None:
                app.terminate()
                app.wait(timeout=3)


with tempfile.TemporaryDirectory() as home:
    os.environ.update(HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home,
                      ZX_NAMESPACE_ROOT=home, XDG_RUNTIME_DIR=home, XDG_CONFIG_DIRS=home, SHELL='/bin/sh', LC_ALL='C.UTF-8')
    check('xfce4-terminal')
    check('build/terminal')
    config = Path(home, 'terminal/config')
    config.parent.mkdir(exist_ok=True)
    config.write_text('confirm_close=false\n')
    check('build/terminal', True)
