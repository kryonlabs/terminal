"""Add tabs to open windows like Xfce, and move running tabs between Kryon windows."""
import os
from pathlib import Path
import signal
import site
import subprocess as sp
import sys
import tempfile
import time
from Xlib import X, display

PROGRAM = 'build/terminal'


def wait_for(read, accept, seconds=8):
    end = time.monotonic() + seconds
    while not accept(value := read()):
        assert time.monotonic() < end, value
        time.sleep(.02)
    return value


def run(*args):
    return sp.run([str(arg) for arg in args], check=True, timeout=8, stdout=sp.PIPE, text=True).stdout


def windows():
    d = display.Display()
    value = d.screen().root.get_full_property(d.intern_atom('_NET_CLIENT_LIST'), X.AnyPropertyType)
    d.close()
    return list(value.value) if value else []


def new_window(before):
    return wait_for(lambda: [window for window in windows() if window not in before], bool)[0]


def activate(window):
    run('xdotool', 'windowactivate', window)
    wait_for(lambda: run('xdotool', 'getactivewindow').strip(), lambda active: active == str(window))


def place(window):
    lines = dict(line.split(':', 1) for line in run('xwininfo', '-id', window).splitlines() if ': ' in line)
    names = '  Absolute upper-left X', '  Absolute upper-left Y', '  Width', '  Height'
    return [int(lines[name]) for name in names]


def entries():
    return log.read_text().split('\n')[:-1] if log.exists() else []


def shells(count):
    lines = wait_for(entries, lambda lines: sum(line.startswith('shell') for line in lines) >= count)
    pids = [line.split()[1] for line in lines if line.startswith('shell')]
    assert len(pids) == count, pids
    return pids


def titled(window, text):
    """A new window opens shortly before its tab arrives."""
    wait_for(lambda: run('xdotool', 'getwindowname', window).strip(), lambda title: title == text)


def answers(window, text, shell):
    """The active tab of WINDOW belongs to SHELL and still takes input."""
    activate(window)
    run('xdotool', 'type', text)
    run('xdotool', 'key', 'Return')
    lines = wait_for(entries, lambda lines: any(line.endswith(' ' + text) for line in lines))
    assert f'{shell} {text}' in lines, (shell, text, lines)


def drag(window, x, y, to_x, to_y):
    """Drag from a point in WINDOW to a point on the desktop."""
    left, top, _, _ = place(window)
    activate(window)
    run('xdotool', 'mousemove', left + x, top + y, 'mousedown', 1)
    for step in range(1, 9):
        run('xdotool', 'mousemove', left + x + (to_x - left - x) * step // 8,
            top + y + (to_y - top - y) * step // 8)
    run('xdotool', 'mouseup', 1)


def stop_all():
    """End every Terminal of this test, including windows that others opened."""
    for folder in Path('/proc').glob('[0-9]*'):
        try:
            words = (folder / 'cmdline').read_bytes().split(b'\0')
            ours = home.encode() in (folder / 'environ').read_bytes()
        except OSError:
            continue
        if ours and words[0] in (PROGRAM.encode(), b'/proc/self/exe'):
            os.kill(int(folder.name), signal.SIGTERM)


def add_tabs(program, name):
    log.unlink(missing_ok=True)
    before = windows()
    apps = []
    for title in 'First', 'Last':
        apps.append(sp.Popen([program, '-T', title], start_new_session=True))
        wait_for(lambda: len(windows()), lambda count: count == len(before) + (len(apps)))
    first, last = [window for window in windows() if window not in before]
    pids = shells(2)
    try:
        for count, window in ((3, last), (4, first), (5, first)):
            activate(window)
            time.sleep(.1)
            run(program, '--tab', '-T', f'Tab{count}')
            pids = shells(count)
            answers(window, f'{name}{count}'.lower(), pids[-1])
        assert len(windows()) == len(before) + 2
    finally:
        for app in apps:
            if app.poll() is None:
                os.killpg(app.pid, signal.SIGTERM)
            app.wait(timeout=5)
        wait_for(windows, lambda left: left == before)
    print(name, 'added tabs to the window that had the focus last', flush=True)


def move_tabs():
    config = Path(home, 'terminal/config')
    config.parent.mkdir(exist_ok=True)
    config.write_text('shortcut_detach=Ctrl+Shift+U\nshow_menubar=false\nalways_show_tabs=true\n'
                      'confirm_close=false\n')
    log.unlink(missing_ok=True)
    before = windows()
    first = None
    try:
        sp.Popen([PROGRAM, '-T', 'One', '--geometry=60x12+0+0', '--tab', '-T', 'Two'], start_new_session=True)
        first = new_window(before)
        one, two = shells(2)
        answers(first, 'typed', two)
        size = place(first)[2:]
        run('xdotool', 'key', 'ctrl+shift+u')
        second = new_window([*before, first])
        titled(second, 'Two')
        answers(second, 'detached', two)
        answers(first, 'stayed', one)
        assert place(second)[2:] == size, (place(second), size)
        shells(2)
        # A program can outlive the window that started it and move on.
        run(PROGRAM, '--tab', '-T', 'Three')
        three = shells(3)[2]
        answers(first, 'third', three)
        run('xdotool', 'windowmove', '--sync', second, 10, 500)
        drag(first, 20, 16, 700, 600)
        third = new_window([*before, first, second])
        titled(third, 'One')
        wait_for(lambda: place(third)[:2], lambda at: abs(at[0] - 700) < 60 and abs(at[1] - 600) < 60)
        answers(third, 'dropped', one)
        answers(first, 'kept', three)
        # The last tab moves too, and its window closes.
        left, top, _, _ = place(second)
        drag(first, 20, 16, left + 300, top + 100)
        wait_for(windows, lambda left: first not in left)
        first = None
        answers(second, 'joined', three)
        # A lone tab dropped on the desktop stays where it is.
        drag(third, 20, 16, 1200, 100)
        time.sleep(.5)
        assert len(windows()) == len(before) + 2
        answers(third, 'alone', one)
        run('xdotool', 'key', 'ctrl+d')
        wait_for(windows, lambda left: third not in left)
        assert f'end {one}' in entries()
        answers(second, 'last', three)
        run('xdotool', 'key', 'ctrl+d')
        answers(second, 'again', two)
        run('xdotool', 'key', 'ctrl+d')
        wait_for(windows, lambda left: left == before)
        assert shells(3) == [one, two, three]
    finally:
        stop_all()
    print('Kryon moved running tabs to new and open windows without losing their programs', flush=True)


if len(sys.argv) > 1:
    home = sys.argv[1]
    assert Path(home, 'shell').exists()
    log = Path(home, 'log')
    manager = sp.Popen(['xfwm4', '--compositor=off'], stderr=sp.DEVNULL)
    try:
        wait_for(lambda: run('xprop', '-root', '_NET_SUPPORTING_WM_CHECK'), lambda text: '0x' in text)
        for program, name in ('xfce4-terminal', 'Xfce'), (PROGRAM, 'Kryon'):
            add_tabs(program, name)
        move_tabs()
    finally:
        manager.terminate()
        manager.wait(timeout=5)
else:
    with tempfile.TemporaryDirectory() as home:
        shell = Path(home, 'shell')
        shell.write_text(f'#!/bin/sh\necho "shell $$" >> {home}/log\n'
                         f'while read -r line; do echo "$$ $line" >> {home}/log; done\necho "end $$" >> {home}/log\n')
        shell.chmod(0o700)
        env = dict(os.environ, HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home, SHELL=str(shell),
                   XDG_RUNTIME_DIR=home, PYTHONPATH=site.getusersitepackages(), NO_AT_BRIDGE='1',
                   ZX_NAMESPACE_ROOT='/')
        env.pop('DESKTOP_STARTUP_ID', None)
        check = sp.run(['dbus-run-session', '--', sys.executable, __file__, home], env=env,
                       stderr=sp.PIPE, text=True, timeout=100)
        if check.returncode:
            sys.exit(check.stderr[-3000:])
