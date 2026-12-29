"""Remap a shortcut, check the PTY, then clear and restore it on relaunch."""
import os
from pathlib import Path
import subprocess as sp
import tempfile
import time


def keys(*names):
    for name in names:
        sp.check_call(['xdotool', 'key', '--delay', '35', name])
        time.sleep(.15)


def edit():
    keys('alt+e', 'End', 'Return')
    sp.check_call(['xdotool', 'type', '--delay', '30', 'shortcut for new tab'])
    keys('Return')


def check_tab(win, shortcut):
    keys(shortcut)
    assert title(win) == 'Terminal', (title(win), config.read_text(), data.read_bytes())
    keys('ctrl+shift+w')
    assert title(win) == 'Keys'


def title(win):
    return sp.check_output(['xdotool', 'getwindowname', win], text=True).strip()


def reference():
    with sp.Popen(['xfce4-terminal', '--disable-server', '-T', 'Reference',
                   '--working-directory', home, '-x', 'sh', '-c',
                   'stty raw -echo; cat >bytes']) as app:
        try:
            win = sp.check_output(['timeout', '5', 'xdotool', 'search', '--sync',
                                   '--onlyvisible', '--name', '^Reference$'], text=True).split()[0]
            sp.check_call(['xdotool', 'windowfocus', '--sync', win])
            time.sleep(.45)
            keys('ctrl+shift+y', 'ctrl+i', 'ctrl+j', 'ctrl+m', 'ctrl+alt+y')
            assert data.read_bytes() == controls, data.read_bytes()
            print('Xfce control keys', controls, flush=True)
        finally:
            app.terminate()
            app.wait(timeout=3)


def run(first):
    with sp.Popen(['build/terminal', '--hide-menubar', '-T', 'Keys',
                   '--working-directory', home, '-x', 'sh', '-c',
                   'stty raw -echo; cat >bytes']) as app:
        try:
            win = sp.check_output(['timeout', '5', 'xdotool', 'search', '--sync',
                                   '--onlyvisible', '--name', '^Keys$'], text=True).split()[0]
            sp.check_call(['xdotool', 'windowfocus', '--sync', win])
            time.sleep(.45)
            if first:
                edit()
                keys('ctrl+shift+w', 'Return')
                assert config.read_text() == '', config.read_text()
                keys('ctrl+shift+y', 'Return', 'Escape')
                assert config.read_text() == 'shortcut_new=Ctrl+Shift+Y\n', config.read_text()
                keys('ctrl+shift+t')
                assert data.read_bytes() == b'\x14', data.read_bytes()
                check_tab(win, 'ctrl+shift+y')
                assert data.read_bytes() == b'\x14', data.read_bytes()
            else:
                check_tab(win, 'ctrl+shift+y')
                keys('F1', 'Return', 'Return', 'BackSpace', 'Return', 'Escape')
                assert config.read_text() == 'shortcut_new=\n', config.read_text()
                keys('ctrl+shift+y', 'ctrl+i', 'ctrl+j', 'ctrl+m', 'ctrl+alt+y', 'ctrl+shift+t')
                assert data.read_bytes() == controls + b'\x14', data.read_bytes()
                keys('alt+h', 'Return')
                # Ziran ignores a repeated Enter for 700 ms when a dialog opens.
                time.sleep(.75)
                keys('Return', 'Return', 'Delete', 'Return', 'Escape')
                assert config.read_text() == 'shortcut_new=Ctrl+Shift+T\n', config.read_text()
                check_tab(win, 'ctrl+shift+t')
            keys('ctrl+shift+q', 'ctrl+Return')
            assert app.wait(timeout=4) == 0
        finally:
            if app.poll() is None:
                app.terminate()
                app.wait(timeout=3)


def navigation():
    config.write_text('shortcut_tab_1=F2\nshortcut_contents=F3\nshortcut_open_menu=F4\n')
    with sp.Popen(['build/terminal', '--hide-menubar', '--show-toolbar', '-T', 'First',
                   '--tab', '-T', 'Second', '--working-directory', home, '-x', 'sh', '-c',
                   'stty raw -echo; cat >bytes']) as app:
        try:
            win = sp.check_output(['timeout', '5', 'xdotool', 'search', '--sync',
                                   '--onlyvisible', '--name', '^Second$'], text=True).split()[0]
            sp.check_call(['xdotool', 'windowfocus', '--sync', win])
            time.sleep(.45)
            keys('F1', 'F10')
            assert data.read_bytes() == b'\x1bOP\x1b[21~', data.read_bytes()
            keys('F2')
            assert title(win) == 'First'
            keys('ctrl+shift+Page_Down', 'F2')
            assert title(win) == 'Second'
            keys('F3', 'x', 'Escape', 'F4', 'Return', 'Return')
            assert title(win) == 'Terminal', (title(win), data.read_bytes())
            assert data.read_bytes() == b'\x1bOP\x1b[21~', data.read_bytes()
            keys('ctrl+shift+q', 'ctrl+Return')
            assert app.wait(timeout=4) == 0
        finally:
            if app.poll() is None:
                app.terminate()
                app.wait(timeout=3)


with tempfile.TemporaryDirectory() as home:
    os.environ.update(HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home,
                      ZX_NAMESPACE_ROOT=home, SHELL='/bin/sh')
    config = Path(home, 'terminal/config')
    config.parent.mkdir()
    config.touch()
    data = Path(home, 'bytes')
    controls = b'\x19\t\n\r\x1b\x19'
    reference()
    run(True)
    run(False)
    navigation()
    print('Conflicts rejected, new shortcut persisted, clear and reset restored shell input')
