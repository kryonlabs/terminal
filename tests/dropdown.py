"""Measure drop-down window placement in an isolated X and XFConf session."""
import os
from pathlib import Path
import signal
import subprocess as sp
import tempfile
import time
from Xlib import display, error


def find_window(d, app, title):
    # Only top-level windows are relevant on our private server without a WM.
    # Helpers from the previous D-Bus session can vanish during enumeration.
    deadline = time.monotonic() + 5
    while app.poll() is None and time.monotonic() < deadline:
        for window in d.screen().root.query_tree().children:
            try:
                if window.get_wm_name() == title:
                    return window
            except error.BadWindow:
                continue
        time.sleep(.05)
    raise AssertionError((title, app.poll()))


def check(command, expected):
    title = "DropDown" + str(expected[0]) + ("Xfce" if len(command) > 1 else "Kryon")
    with sp.Popen([*command, '--disable-server', '--drop-down', '-T', title],
                  start_new_session=True) as app:
        try:
            d = display.Display()
            try:
                window = find_window(d, app, title)
                time.sleep(.5)
                # Xfce may unmap when no window manager grants focus.
                if command[0] == 'build/terminal':
                    assert window.get_attributes().map_state == 2
                g = window.get_geometry()
                actual = g.x, g.y, g.width, g.height
                print(command[-1], actual, flush=True)
                assert actual == expected, (actual, expected)
            finally:
                d.close()
        finally:
            if app.poll() is None:
                os.killpg(app.pid, signal.SIGTERM)
                app.wait(timeout=3)


with tempfile.TemporaryDirectory() as home:
    os.environ.update(HOME=home, XDG_CONFIG_HOME=home, XDG_RUNTIME_DIR=home,
                      XDG_CONFIG_DIRS=home, XDG_STATE_HOME=home, NO_AT_BRIDGE='1',
                      ZX_NAMESPACE_ROOT=home, SHELL='/bin/sh')
    check(['dbus-run-session', '--', 'xfce4-terminal'], (128, 0, 1024, 512))
    check(['build/terminal'], (128, 0, 1024, 512))
    config = Path(home, 'terminal/config')
    config.parent.mkdir(exist_ok=True)
    config.write_text('dropdown_width=50\ndropdown_height=25\ndropdown_position=100\n'
                      'dropdown_position_vertical=75\n')
    check(['build/terminal'], (640, 576, 640, 256))
