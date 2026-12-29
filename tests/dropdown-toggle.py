"""Compare showing, hiding and reusing one drop-down window with Xfce under a private xfwm4."""
import os
from pathlib import Path
import signal
import site
import subprocess as sp
import sys
import tempfile
import time
from Xlib import X, display, error

AREA = (128, 0, 1024, 512)


def wait_for(read, accept, seconds=8):
    end = time.monotonic() + seconds
    while not accept(value := read()):
        assert time.monotonic() < end, value
        time.sleep(.02)
    return value


class Desktop:
    """One X connection that sees windows, focus and launch notifications."""

    def __init__(self):
        self.d = display.Display()
        self.root = self.d.screen().root
        self.root.change_attributes(event_mask=X.PropertyChangeMask)
        self.other = self.root.create_window(0, 600, 200, 100, 0, X.CopyFromParent)
        self.other.set_wm_name('Other')
        self.other.map()
        self.d.sync()

    def clients(self):
        value = self.root.get_full_property(self.d.intern_atom('_NET_CLIENT_LIST'), X.AnyPropertyType)
        return list(value.value) if value else []

    def area(self, window):
        try:
            if window.get_attributes().map_state != X.IsViewable:
                return None
            place, size = window.translate_coords(self.root, 0, 0), window.get_geometry()
            return -place.x, -place.y, size.width, size.height
        except error.BadWindow:
            return None

    def focus_other(self):
        wait_for(lambda: self.other.id in self.clients(), bool)
        sp.run(['xdotool', 'windowactivate', str(self.other.id)], check=True, timeout=5)
        wait_for(self.active, lambda active: active == self.other.id)

    def active(self):
        value = self.root.get_full_property(self.d.intern_atom('_NET_ACTIVE_WINDOW'), X.AnyPropertyType)
        return value.value[0] if value and value.value else 0

    def launches(self):
        text = b''
        while self.d.pending_events():
            event = self.d.next_event()
            if event.type == X.ClientMessage and event.data[0] == 8:
                text += bytes(event.data[1])
        return text


def check(program, name, desk, log):
    options = [program, '--drop-down']

    def ask(*more, first=False):
        app = sp.Popen([*options, *more], start_new_session=True)
        if not first:
            assert app.wait(timeout=5) == 0
        return app

    before = desk.clients()
    log.unlink(missing_ok=True)
    app = ask(first=True)
    try:
        # A program without its own server process returns at once.
        found = wait_for(lambda: [w for w in desk.clients() if w not in before], bool)
        window = desk.d.create_resource_object('window', found[0])
        wait_for(lambda: desk.area(window), lambda area: area == AREA)
        wait_for(desk.active, lambda active: active == window.id)
        wait_for(lambda: log.exists() and log.read_text().count('shell'), lambda count: count == 1)
        for _ in range(2):
            ask('--startup-id=again_TIME0')
            wait_for(lambda: desk.area(window), lambda area: area is None)
            wait_for(desk.launches, lambda text: b'remove: ID="again_TIME0"' in text.replace(b'\0', b'')
                     if name == 'Kryon' else True)
            ask()
            wait_for(lambda: desk.area(window), lambda area: area == AREA)
            wait_for(desk.active, lambda active: active == window.id)
        desk.focus_other()
        wait_for(lambda: desk.area(window), lambda area: area is None)
        assert log.read_text().count('shell') == 1, 'the shell must keep running'
        sp.run([program, '--tab', '--drop-down', '-T', 'Added'], check=True, timeout=5)
        wait_for(lambda: desk.area(window), lambda area: area == AREA)
        wait_for(lambda: log.read_text().count('shell'), lambda count: count == 2)
        print(name, 'toggled one drop-down, hid it without focus and added a tab to it', flush=True)
        return window
    finally:
        sp.run(['pkill', '-f', '-s', str(app.pid), '.'], timeout=5)
        if app.poll() is None:
            os.killpg(app.pid, signal.SIGTERM)
        app.wait(timeout=5)
        wait_for(desk.clients, lambda clients: clients == before)


def kryon_options(desk, home, log):
    program = 'build/terminal'
    config = Path(home, 'terminal/config')
    config.parent.mkdir(exist_ok=True)

    def ask():
        sp.run([program, '--drop-down'], check=True, timeout=5)

    def start(text):
        config.write_text(text)
        log.unlink(missing_ok=True)
        before = desk.clients()
        app = sp.Popen([program, '--drop-down'], start_new_session=True)
        found = wait_for(lambda: [w for w in desk.clients() if w not in before], bool)
        # The new window asks for the focus before it starts the shell.
        wait_for(log.exists, bool)
        return app, desk.d.create_resource_object('window', found[0])

    def stop(app):
        os.killpg(app.pid, signal.SIGTERM)
        app.wait(timeout=5)

    # The window slides, but the shell keeps its size.
    app, window = start('dropdown_animation_time=500\n')
    try:
        for shown in (True, False, True):
            heights = []
            wait_for(lambda: desk.area(window), lambda area: heights.append(area and area[3]) or
                     (area == AREA if shown else area is None))
            between = [height for height in heights if height and 1 < height < 512]
            assert len(set(between)) > 4 and between == sorted(between, reverse=not shown), heights
            if shown:
                wait_for(desk.active, lambda active: active == window.id)
            ask()
        time.sleep(.6)
        sizes = log.read_text().split('\n')[1:-1]
        # The shell can start before the first layout, with the default size.
        assert len({*sizes} - {'24 80'}) == 1, sizes
    finally:
        stop(app)
    print('Kryon slides the drop-down in both directions without resizing the shell', flush=True)

    # An open window without focus gets it back. Keep Open ignores the focus.
    app, window = start('dropdown_keep_open=true\ndropdown_toggle_focus=true\ndropdown_opacity=60\n')
    try:
        wait_for(desk.active, lambda active: active == window.id)
        desk.focus_other()
        time.sleep(.3)
        assert desk.area(window) == AREA
        opacity = window.get_full_property(desk.d.intern_atom('_NET_WM_WINDOW_OPACITY'), X.AnyPropertyType)
        assert opacity.value[0] == int(.6 * 0xffffffff)
        ask()
        wait_for(desk.active, lambda active: active == window.id)
        assert desk.area(window) == AREA
        ask()
        wait_for(lambda: desk.area(window), lambda area: area is None)
        ask()
        wait_for(desk.active, lambda active: active == window.id)
        # The button beside the tabs hides it again on focus loss.
        sp.run(['xdotool', 'mousemove', '--window', str(window.id), '900', '16', 'click', '1'], check=True)
        time.sleep(.3)
        desk.focus_other()
        wait_for(lambda: desk.area(window), lambda area: area is None)
    finally:
        stop(app)
    print('Kryon keeps, focuses and hides the drop-down as configured', flush=True)


if len(sys.argv) > 1:
    home = sys.argv[1]
    assert Path(home, 'shell').exists()
    manager = sp.Popen(['xfwm4', '--compositor=off'], stderr=sp.DEVNULL)
    try:
        d = display.Display()
        wait_for(lambda: d.screen().root.get_full_property(
            d.intern_atom('_NET_SUPPORTING_WM_CHECK'), X.AnyPropertyType), bool)
        desk = Desktop()
        desk.focus_other()
        log = Path(home, 'log')
        check('xfce4-terminal', 'Xfce', desk, log)
        check('build/terminal', 'Kryon', desk, log)
        kryon_options(desk, home, log)
    finally:
        manager.terminate()
        manager.wait(timeout=5)
else:
    with tempfile.TemporaryDirectory() as home:
        shell = Path(home, 'shell')
        # Report every size of the terminal.
        shell.write_text(f'#!/bin/sh\necho shell >> {home}/log\n'
                         f'log() {{ stty size >> {home}/log; }}\ntrap log WINCH\n'
                         'log\nsleep 1000 &\nuntil wait $!; do :; done\n')
        shell.chmod(0o700)
        env = dict(os.environ, HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home, SHELL=str(shell),
                   XDG_RUNTIME_DIR=home, PYTHONPATH=site.getusersitepackages(), NO_AT_BRIDGE='1', ZX_NAMESPACE_ROOT='/')
        env.pop('DESKTOP_STARTUP_ID', None)
        run = sp.run(['dbus-run-session', '--', sys.executable, __file__, home], env=env,
                     stderr=sp.PIPE, text=True, timeout=100)
        if run.returncode:
            sys.exit(run.stderr[-3000:])
