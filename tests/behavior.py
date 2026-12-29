"""Compare what Xfce and Kryon Terminal do on bells, output, ended programs and menu keys.

Every group runs on its own private display. Name groups to run only those.
"""
import ctypes
import os
from pathlib import Path
import shlex
import subprocess as sp
import threading
import time
from Xlib import X
from gi.repository import Gio, GLib
from pair import COLUMNS, KRYON, XFCE, Terminal, passed, primary, run_groups, wait_for, xdo


def key(*names, pause=.2):
    for name in names:
        xdo('key', '--delay', '35', name)
        time.sleep(pause)


def write(text):
    xdo('type', '--delay', '30', text)
    time.sleep(.25)


class Bells:
    """Counts the bells of the X server."""

    def __init__(self):
        self.lib = lib = ctypes.CDLL('libX11.so.6')
        lib.XOpenDisplay.restype = ctypes.c_void_p
        self.display = display = ctypes.c_void_p(lib.XOpenDisplay(None))
        unused = [ctypes.byref(ctypes.c_int()) for _ in range(5)]
        assert lib.XkbQueryExtension(display, *unused)
        core_keyboard, bell = ctypes.c_uint(0x100), ctypes.c_ulong(1 << 8)
        assert lib.XkbSelectEvents(display, core_keyboard, bell, bell)
        lib.XSync(display, 0)

    def count(self):
        event, count = (ctypes.c_int * 48)(), 0
        while self.lib.XPending(self.display):
            self.lib.XNextEvent(self.display, event)
            count += 1
        return count


def urgent(window):
    return 'urgency hint bit is set' in sp.check_output(['xprop', '-id', window.window], text=True)


def bell():
    bells = Bells()
    for sound, attention in ((False, False), (True, False), (False, True)):
        seen = []
        for program in (XFCE, KRYON):
            with Terminal(program, r"sleep 2; printf '\a'; sleep 30",
                          {'audible_bell': str(sound).lower(), 'urgent_bell': str(attention).lower()},
                          {'misc-bell': sound, 'misc-bell-urgent': attention}, focus=False) as window:
                before = bells.count(), urgent(window)
                time.sleep(2.5)
                seen.append((before, bells.count(), urgent(window)))
        assert seen[0] == seen[1] == ((0, False), int(sound), attention), (sound, attention, seen)
    passed('A bell rings and asks for attention only when asked to')


def mark(window):
    """How strongly the magenta of new output shows in the bars above the terminal."""
    rows = window.pixels()[:len(window.pixels()) // 3]
    return max(red + blue - 2 * green for row in rows for red, green, blue in row)


def activity():
    for program in (XFCE, KRYON):
        tabs = ['--active-tab', '--tab', '-T', 'Pair 2', '-e',
                "sh -c 'read a; sleep 1; echo new; sleep 5.5; echo more; sleep 30'"]
        with Two(program, tabs) as window:
            assert mark(window) < 90, mark(window)
            key('ctrl+Next')
            key('Return', 'ctrl+Prior', pause=.15)
            assert mark(window) < 90, mark(window)
            wait_for(lambda: mark(window), lambda level: level > 330, 4)
            old = wait_for(lambda: mark(window), lambda level: 100 < level < 300, 4)
            wait_for(lambda: mark(window), lambda level: level > 330, 6)
            key('ctrl+Next', pause=.4)
            assert mark(window) < 90, mark(window)
            passed(program, 'colors a tab with new output, then weakens the color to', old)


class Two(Terminal):
    """A window with a second tab."""

    def __init__(self, program, second):
        super().__init__(program, 'sleep 60',
                         {'tab_activity_color': '#ff00ff', 'tab_activity_timeout': '2',
                          'dynamic_title_mode': 'ignore'},
                         {'tab-activity-color': '#ff00ff', 'tab-activity-timeout': 2,
                          'title-mode': 'TERMINAL_TITLE_HIDE'}, more=second)


def relaunch():
    """Tab, Tab and Return reach the button in Xfce. Kryon has the same menu command."""
    for program in (XFCE, KRYON):
        for show in (True, False):
            heights = []
            with Terminal(program, 'echo run >>runs; read a; exit 3',
                          {'show_relaunch': str(show).lower()},
                          {'misc-show-relaunch-dialog': show}, options=['--hold']) as window:
                runs = window.home / 'runs'
                heights.append(bars(window))
                key('Return', pause=.6)
                heights.append(bars(window))
                assert (heights[1] > heights[0]) == show, (program, show, heights)
                assert runs.read_text().count('run') == 1
        passed(program, 'offers to run a finished command again, unless that is off')
    with Terminal(KRYON, 'echo run >>runs; read a; exit 3', options=['--hold']) as window:
        runs = window.home / 'runs'
        key('Return', pause=.6)
        width, height = window.size
        xdo('mousemove', '--window', window.window, width - 220, 20, 'click', 1)
        time.sleep(.5)
        assert runs.read_text().count('run') == 2 and bars(window) == 0, runs.read_text()
        key('Return', pause=.6)
        xdo('mousemove', '--window', window.window, width - 110, 20, 'click', 1)
        wait_for(window.config.read_text, lambda text: 'show_relaunch=false' in text)
        assert bars(window) == 0
    passed('The bar runs the command again, or never asks again')


def bars(window):
    """The height of the area above the black terminal."""
    column = [row[window.size[0] // 2] for row in window.pixels()]
    return next(y for y, color in enumerate(column) if max(color) < 30)


def access():
    """Alt with a letter opens a menu, and a second letter runs its command."""
    for program in (XFCE, KRYON):
        with Terminal(program, 'sleep 60', {'show_menubar': 'true'},
                      {'misc-menubar-default': True}) as window:
            before = set(windows())
            key('alt+f', 'n', pause=.5)
            wait_for(lambda: set(windows()) - before, bool, 10)
            passed(program, 'opens a new window with Alt+F, N')
    with Terminal(KRYON, 'stty raw -echo; cat >received', {'show_menubar': 'true'}) as window:
        key('alt+e', 'Right', 'Right', 'l', pause=.35)
        write('#00ff00')
        key('Return', pause=.35)
        assert mark(window) < 90
        key('alt+t', 's', 'ctrl+a', pause=.35)
        write('Renamed')
        key('Return', pause=.4)
        name = sp.check_output(['xdotool', 'getwindowname', window.window], text=True)
        assert name.startswith('Renamed'), name
        key('alt+f', 'Escape', 'x', pause=.3)
        got = (window.home / 'received').read_bytes()
        assert got == b'x', got
    with Terminal(KRYON, 'stty raw -echo; cat >received',
                  {'show_menubar': 'true', 'disable_menu_mnemonics': 'true',
                   'shortcut_new': 'Alt+T', 'shortcut_quit': 'Shift+Home',
                   'confirm_job': 'false', 'confirm_close': 'false'}) as window:
        key('alt+f', 'alt+t', pause=.4)
        assert (window.home / 'received').read_bytes() == b'\x1bf'
        name = sp.check_output(['xdotool', 'getwindowname', window.window], text=True)
        assert not name.startswith('Pair'), name
        key('shift+Home')
        wait_for(window.process.poll, lambda status: status == 0)
    passed('Arrows move between open menus, and Alt shortcuts replace the menu keys')


def inherit():
    seen = []
    for program in (XFCE, KRYON):
        for setting in (False, True):
            with Terminal(program, 'sleep 60', {'inherit_geometry': str(setting).lower()},
                          {'misc-inherit-geometry': setting}) as window:
                (width, height), before = window.cell, set(windows())
                xdo('windowsize', '--sync', window.window, round(window.size[0] + 20 * width),
                    round(window.size[1] + 6 * height))
                time.sleep(.5)
                key('ctrl+shift+n')
                new = wait_for(lambda: set(windows()) - before, bool, 10).pop()
                time.sleep(1)
                shape = window.display.create_resource_object('window', int(new)).get_geometry()
                seen.append((abs(shape.width / width - 60) < 2, setting))
    assert all(same == setting for same, setting in seen), seen
    passed('A new window has the default size, or that of the current one')


def finding():
    middle = {}
    for opacity in ('100', '40'):
        with Terminal(KRYON, r"printf '\033[?25l'; sleep 60", {'find_opacity': opacity}) as window:
            key('ctrl+shift+f')
            middle[opacity] = wait_for(
                lambda: max(sum(color) for row in window.pixels() for color in row[:60]), bool)
    assert 0 < middle['40'] < middle['100'], middle
    passed('The Find dialog can be see-through:', middle)


def windows():
    return sp.run(['xdotool', 'search', '--onlyvisible', '--class', 'terminal'],
                  capture_output=True, text=True).stdout.split()


def zoom():
    # The window keeps its size in Kryon and its cells in Xfce, so count what fits.
    steps = ['ctrl+plus', 'ctrl+plus', 'ctrl+minus', 'ctrl+KP_Add', 'ctrl+KP_Subtract', 'ctrl+0']
    seen = {}
    for program in (XFCE, KRYON):
        with Terminal(program, r"printf '\033[?25l████'; sleep 60") as window:
            seen[program] = []
            for step in steps:
                key(step, pause=.4)
                rows = window.pixels()
                seen[program].append(sum(row[window.origin[0] + 3] == (255, 255, 255) for row in rows))
    assert seen[XFCE] == seen[KRYON], seen
    passed('Zooming in and out gives rows of', *seen[KRYON], 'pixels')


def presets():
    with Terminal(KRYON, r"printf '\033[?25l'; sleep 60") as window:
        key('alt+e', 'End', 'Return', pause=.4)
        write('color preset')
        key('Return', pause=.4)
        write('solarized dark')
        key('Return', 'Escape', pause=.4)
        text = window.config.read_text()
        assert 'terminal_background=#002b36' in text and 'color_preset' not in text, text
        wait_for(lambda: window.colors()[0], lambda color: color == (0, 0x2b, 0x36))
        # An exact name wins over a longer one that contains it.
        key('alt+e', 'End', 'Return', pause=.4)
        write('blinking text')
        key('Return', pause=.4)
        write('focused')
        key('Return', 'Escape', pause=.4)
        assert 'text_blink=focused' in window.config.read_text(), window.config.read_text()
    passed('A color preset and a choice are saved from their lists')


WATCHER = '''<node><interface name="org.kde.StatusNotifierWatcher">
<method name="RegisterStatusNotifierItem"><arg type="s" direction="in"/></method>
<method name="RegisterStatusNotifierHost"><arg type="s" direction="in"/></method>
<property name="IsStatusNotifierHostRegistered" type="b" access="read"/>
<property name="RegisteredStatusNotifierItems" type="as" access="read"/>
<property name="ProtocolVersion" type="i" access="read"/>
<signal name="StatusNotifierHostRegistered"/></interface></node>'''


def icon():
    """Act as the notification area of a desktop on a private bus."""
    bus = Gio.TestDBus.new(Gio.TestDBusFlags.NONE)
    bus.up()
    try:
        os.environ['DBUS_SESSION_BUS_ADDRESS'] = bus.get_bus_address()
        os.environ['DISPLAY'] = os.environ['DISPLAY']  # The bus unset it for child processes.
        connection = Gio.DBusConnection.new_for_address_sync(
            bus.get_bus_address(), Gio.DBusConnectionFlags.AUTHENTICATION_CLIENT |
            Gio.DBusConnectionFlags.MESSAGE_BUS_CONNECTION, None, None)
        items = []

        def call(_connection, sender, _path, _interface, method, arguments, invocation):
            if method == 'RegisterStatusNotifierItem':
                name = arguments.unpack()[0]
                items.append((sender, name) if name.startswith('/') else (name, '/StatusNotifierItem'))
            invocation.return_value(None)

        values = {'IsStatusNotifierHostRegistered': GLib.Variant('b', True),
                  'RegisteredStatusNotifierItems': GLib.Variant('as', []),
                  'ProtocolVersion': GLib.Variant('i', 0)}
        connection.register_object('/StatusNotifierWatcher',
                                   Gio.DBusNodeInfo.new_for_xml(WATCHER).interfaces[0],
                                   call, lambda *names: values[names[-1]], None)
        connection.call_sync('org.freedesktop.DBus', '/', 'org.freedesktop.DBus', 'RequestName',
                             GLib.Variant('(su)', ('org.kde.StatusNotifierWatcher', 0)), None, 0, -1)

        # Answer calls while the main thread waits for a window.
        threading.Thread(target=GLib.MainLoop().run, daemon=True).start()

        def ask(path, interface, method, arguments=None):
            result = connection.call_sync(items[-1][0], path, interface, method, arguments, None, 0, 3000)
            return result.unpack()

        def visible():
            return bool(sp.run(['xdotool', 'search', '--onlyvisible', '--name', '^Pair'],
                               capture_output=True, text=True).stdout.split())

        # Xfce has a legacy icon here, so only Kryon shows one on this bus.
        with Terminal(KRYON, 'sleep 60', {'confirm_job': 'false'}, options=['--drop-down'],
                      bus=False) as window:
            wait_for(lambda: items, bool)
            item = 'org.kde.StatusNotifierItem'
            title = ask(items[-1][1], 'org.freedesktop.DBus.Properties', 'Get',
                        GLib.Variant('(ss)', (item, 'Title')))[0]
            click = GLib.Variant('(ii)', (0, 0))
            for shown in (False, True):
                ask(items[-1][1], item, 'Activate', click)
                wait_for(visible, lambda value: value == shown)
            menu = ask(items[-1][1], 'org.freedesktop.DBus.Properties', 'Get',
                       GLib.Variant('(ss)', (item, 'Menu')))[0]
            layout = ask(menu, 'com.canonical.dbusmenu', 'GetLayout',
                         GLib.Variant('(iias)', (0, -1, [])))[1]
            labels = {entry[1].get('label'): entry[0] for entry in layout[2]}
            assert set(labels) - {None, ''} == {'Preferences…', 'Close Window'}, layout
            ask(menu, 'com.canonical.dbusmenu', 'Event',
                GLib.Variant('(isvu)', (labels['Close Window'], 'clicked', GLib.Variant('i', 0), 0)))
            wait_for(window.process.poll, lambda status: status == 0)
        count = len(items)
        with Terminal(KRYON, 'sleep 60', {'dropdown_status_icon': 'false'}, options=['--drop-down'],
                      bus=False):
            time.sleep(1)
            assert len(items) == count
        passed(f'The icon {title!r} toggles the drop-down window and closes it, unless it is off')
    finally:
        bus.down()


def keyboard():
    """Programs learn when their terminal gets and loses the keyboard."""
    script = r"""stty raw -echo; printf '\033[?1004h'; exec cat >>"$HOME/seen$$" """
    tabs = ['--active-tab', '--tab', '-T', 'Pair 2', '-e', f'sh -c {shlex.quote(script)}']
    results = []
    for program in (XFCE, KRYON):
        with Terminal(program, script, {'dynamic_title_mode': 'ignore'},
                      {'title-mode': 'TERMINAL_TITLE_HIDE'}, more=tabs) as window:
            def reports():
                time.sleep(.4)
                return sorted(file.read_text() for file in window.home.glob('seen*'))
            seen = [wait_for(reports, lambda found: len(found) == 2 and '\x1b[I' in ''.join(found))]
            window.display.set_input_focus(X.NONE, X.RevertToNone, X.CurrentTime)
            window.display.sync()
            seen.append(reports())
            xdo('windowfocus', '--sync', window.window)
            seen.append(reports())
            key('ctrl+Next')
            seen.append(reports())
            results.append(seen)
    assert results[0] == results[1], results
    passed('Two programs learn who has the keyboard:', results[1][-1])


def typed(window, end):
    """What the program has read after another key."""
    xdo('key', end)
    return wait_for(lambda: (window.home / 'seen').read_text(), lambda text: text.endswith(end))


def wheel():
    """The wheel moves by a tenth of the rows, with arrow keys in a full-screen program."""
    lines = r"seq -f 'line%03g' 200; "
    seen = {}
    for rows in (12, 31):
        for program in (XFCE, KRYON):
            for name, start in (('history', ''), ('full screen', r"printf '\033[?1049h'; "),
                                ('own keys', r"printf '\033[?1049h\033[?1h'; "),
                                ('switched off', r"printf '\033[?1049h\033[?1007l'; ")):
                script = f'{lines}{start}stty raw -echo; exec cat >>seen'
                with Terminal(program, script, options=[f'--geometry={COLUMNS}x{rows}+10+10']) as window:
                    xdo('mousemove', '--window', window.window, 30, 30)
                    xdo('click', 4)
                    keys = typed(window, 'q')
                    if not start:
                        xdo('mousemove', '--window', window.window, 30, 12, 'click', '--repeat', 2, 1)
                        time.sleep(.3)
                        keys += primary()
                    xdo('click', 5)
                    seen.setdefault((rows, name), []).append((keys, typed(window, 'z')))
    different = {name: pair for name, pair in seen.items() if pair[0] != pair[1]}
    assert not different, different
    passed('The wheel moves', seen[12, 'history'][1][0], 'and', seen[31, 'full screen'][1][1])


def resizing():
    """A program asks for a size, for one side of it and for a number of rows."""
    seen = []
    for program in (XFCE, KRYON):
        with Terminal(program, 'trap "" WINCH; sleep 1; stty size >>seen; for size in "8;20;60" "8;0;50" "8;15" "30" "8;9;33"; do '
                      r'read a; printf "\033[${size}t"; sleep 1; stty size >>seen; done; sleep 30') as window:
            place = window.client.translate_coords(window.display.screen().root, 0, 0)
            wait_for((window.home / 'seen').exists, bool)
            for step in range(2, 7):
                key('Return')
                wait_for((window.home / 'seen').read_text, lambda text: text.count('\n') == step)
            moved = window.client.translate_coords(window.display.screen().root, 0, 0)
            assert (moved.x, moved.y) == (place.x, place.y)
            seen.append((window.home / 'seen').read_text().split('\n'))
    assert seen[0] == seen[1], seen
    passed('A program resizes its window to', *seen[1])


groups = [bell, keyboard, wheel, resizing, activity, relaunch, access, inherit, finding, zoom, presets, icon]
run_groups(__file__, groups)
