"""Compare window states and startup hints with Xfce under a private xfwm4."""
import os
from pathlib import Path
import re
import signal
import subprocess as sp
import sys
import tempfile
import time


def output(*args):
    return sp.run(args, capture_output=True, text=True, timeout=10).stdout


def wait_for(read, accept):
    end = time.monotonic() + 8
    while not accept(value := read()):
        assert time.monotonic() < end, value
        time.sleep(.04)
    return value


class Terminal:
    def __init__(self, program, name, *options, **environment):
        self.process = sp.Popen([program, '--disable-server', '-T', name, *options],
                                env=dict(os.environ, **environment), start_new_session=True)
        self.window = wait_for(lambda: output('xdotool', 'search', '--name', f'^{name}$'), bool).split()[-1]

    def properties(self):
        return output('xprop', '-id', self.window)

    def has(self, *parts):
        return wait_for(self.properties, lambda text: all(part in text for part in parts))

    def lacks(self, part):
        return wait_for(self.properties, lambda text: part not in text)

    def frame(self, visible):
        top = r'_NET_FRAME_EXTENTS\(CARDINAL\) = \d+, \d+, (\d+)'
        wait_for(self.properties, lambda text: (re.search(top, text) or '00')[1] != '0'
                 if visible else re.search(top, text) and re.search(top, text)[1] == '0')

    def press(self, *keys):
        sp.run(['xdotool', 'key', *keys], check=True, timeout=5)

    def __enter__(self):
        return self

    def __exit__(self, *_):
        if self.process.poll() is None:
            os.killpg(self.process.pid, signal.SIGTERM)
        self.process.wait(timeout=5)


def check(program):
    name = 'Xfce' if 'xfce' in program else 'Kryon'
    with Terminal(program, name + 'Role', '--role=log-view', '--startup-id=launch_TIME12',
                  '--minimize') as app:
        text = app.has('WM_WINDOW_ROLE(STRING) = "log-view"', 'window state: Iconic')
        assert name == 'Xfce' or '_NET_STARTUP_ID(UTF8_STRING) = "launch_TIME12"' in text, text
    # An unusable DISPLAY proves that the option chooses the server.
    with Terminal(program, name + 'State', '--display=' + os.environ['DISPLAY'],
                  DISPLAY=os.environ['DISPLAY'] if name == 'Xfce' else ':987') as app:
        app.has('window state: Normal')
        wait_for(lambda: output('xdotool', 'getactivewindow').strip(), lambda text: text == app.window)
        app.frame(True)
        app.press('F11')
        app.has('_NET_WM_STATE_FULLSCREEN')
        app.press('F11')
        app.lacks('_NET_WM_STATE_FULLSCREEN')
        if name == 'Kryon':
            app.press('ctrl+shift+u')
            app.frame(False)
            app.press('ctrl+shift+u')
            app.frame(True)
    with Terminal(program, name + 'Full', '--fullscreen') as app:
        app.has('_NET_WM_STATE_FULLSCREEN')
    print(name, 'role, display, startup notification, minimized start and fullscreen passed',
          flush=True)


if len(sys.argv) > 1:
    # Failures of the session services of xfwm4 are not failures of the check.
    manager = sp.Popen(['xfwm4', '--compositor=off'], stderr=sp.DEVNULL)
    try:
        wait_for(lambda: output('xprop', '-root', '_NET_SUPPORTING_WM_CHECK'), lambda text: '0x' in text)
        for program in ['xfce4-terminal', 'build/terminal']:
            check(program)
    finally:
        manager.terminate()
        manager.wait(timeout=5)
else:
    with tempfile.TemporaryDirectory() as home:
        config = Path(home, 'terminal/config')
        config.parent.mkdir()
        config.write_text('shortcut_borders=Ctrl+Shift+U\n')
        env = dict(os.environ, HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home, SHELL='/bin/sh',
                   NO_AT_BRIDGE='1', ZX_NAMESPACE_ROOT='/')
        env.pop('DESKTOP_STARTUP_ID', None)
        run = sp.run(['dbus-run-session', '--', sys.executable, __file__, 'inside'], env=env,
                     stderr=sp.PIPE, text=True, timeout=100)
        if run.returncode:
            sys.exit(run.stderr)
