"""Check the live tab menu and custom title colors on the private X display."""
import os
import subprocess as sp
import tempfile
import time
from Xlib import X, display


def keys(*names):
    for name in names:
        sp.check_call(['xdotool', 'key', '--delay', '35', name])
        time.sleep(.15)


def title(expected):
    actual = sp.check_output(['xdotool', 'getwindowname', win], text=True).strip()
    assert actual == expected, (actual, expected)


def red_label():
    screen = display.Display()
    try:
        window = screen.create_resource_object('window', int(win))
        assert screen.screen().root_depth == 24
        strip = window.get_image(0, 28, 240, 30, X.ZPixmap, 0xffffffff).data
        # The private Xvfb server uses little-endian BGRX.
        return sum(strip[i + 2] > 205 and strip[i + 1] < 70 and strip[i] < 70
                   for i in range(0, len(strip), 4))
    finally:
        screen.close()


def color_dialog():
    keys('alt+t', 'Down', 'Down', 'Down', 'Return', 'ctrl+a')


with tempfile.TemporaryDirectory() as home:
    os.environ.update(HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home,
                      ZX_NAMESPACE_ROOT=home, SHELL='/bin/sh')
    with sp.Popen(['build/terminal', '--new-tab-adjacent=true', '-T', 'First', '--tab', '-T', 'Second',
                   '--tab', '-T', 'Third']) as app:
        try:
            win = sp.check_output(['timeout', '5', 'xdotool', 'search', '--sync',
                                   '--onlyvisible', '--name', '^Third$'], text=True).split()[0]
            sp.check_call(['xdotool', 'windowfocus', '--sync', win])
            keys('alt+a', 'End', 'Up', 'Return')
            title('Second')
            assert not red_label()
            color_dialog()
            sp.check_call(['xdotool', 'type', '--delay', '40', '#ff0000'])
            keys('Return')
            assert red_label() > 5, red_label()
            keys('ctrl+shift+Page_Down', 'alt+1', 'alt+a', 'End', 'Return')
            title('Second')
            keys('ctrl+shift+w')
            assert not red_label()
            keys('ctrl+shift+d')
            title('Second')
            assert red_label() > 5
            color_dialog()
            keys('BackSpace', 'Return')
            assert not red_label()
            keys('alt+1', 'ctrl+shift+t', 'alt+2')
            title('Terminal')
            keys('alt+3')
            title('Third')
            keys('ctrl+shift+q', 'ctrl+Return')
            assert app.wait(timeout=4) == 0
            print('Tab menu followed reorder, custom title color survived undo and reset')
        finally:
            if app.poll() is None:
                app.terminate()
                app.wait(timeout=3)
