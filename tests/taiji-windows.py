"""Move running Taiji shells between windows of an installed Taiji under a private xfwm4.

With an argument, use that Terminal image and the SDK's current runner instead of the
installed ones."""
import os
from pathlib import Path
import shutil
import site
import subprocess as sp
import sys
import tempfile
import time

TAIJI = Path('../../taijios/taiji').resolve()
SDK = Path('../../ziran/ziran').resolve()


def wait_for(read, accept, seconds=12):
    end = time.monotonic() + seconds
    while not accept(value := read()):
        assert time.monotonic() < end, value
        time.sleep(.03)
    return value


def run(*args):
    return sp.run([str(arg) for arg in args], check=True, timeout=10, stdout=sp.PIPE, text=True).stdout


def windows(name='org.taijios.Terminal'):
    found = sp.run(['xdotool', 'search', '--onlyvisible', '--class', name],
                   stdout=sp.PIPE, text=True, timeout=10).stdout
    return found.split()


def new_window(before):
    return wait_for(lambda: [window for window in windows() if window not in before], bool)[0]


def key(window, *names):
    run('xdotool', 'windowactivate', window)
    wait_for(lambda: run('xdotool', 'getactivewindow').strip(), lambda active: active == window)
    for name in names:
        run('xdotool', 'key', name)
        time.sleep(.15)


def write(window, text):
    key(window)
    run('xdotool', 'type', '--delay', '15', text)


def line(window, text):
    write(window, text)
    key(window, 'Return')


def proof(path):
    """Wait for a file that a guest command writes."""
    file = guest / path
    return wait_for(lambda: file.read_text() if file.exists() else '', bool)


def check():
    taiji = sp.Popen([Path(home, 'bin/taiji'), '--terminal'])
    first = new_window([])
    line(first, 'cd /usr')
    line(first, 'write one ready')
    proof('usr/one')
    # A second tab keeps its shell, folder and unfinished command when it moves.
    key(first, 'ctrl+shift+t')
    time.sleep(.5)
    line(first, 'cd /home')
    line(first, 'write two ready')
    proof('home/two')
    write(first, 'write three moved')
    key(first, 'ctrl+shift+u')
    second = new_window([first])
    time.sleep(1)
    key(second, 'Return')
    assert proof('home/three').strip() == 'moved'
    # The folder of the moved shell still leads new tabs.
    line(second, 'cd /usr')
    key(second, 'ctrl+shift+t')
    time.sleep(.5)
    line(second, 'write four beside')
    assert proof('usr/four').strip() == 'beside'
    # A leading --tab uses the window at hand, whose own shell runs the command.
    count = len(windows())
    line(first, 'terminal --tab --working-directory /home')
    time.sleep(1.5)
    line(first, 'write five tab')
    assert proof('home/five').strip() == 'tab' and len(windows()) == count
    # The guest's Explorer opens the folder of the active tab.
    key(first, 'ctrl+shift+e')
    explorer = wait_for(lambda: windows('org.taijios.Explorer'), bool)[0]
    wait_for(lambda: run('xdotool', 'getwindowname', explorer), lambda title: 'home' in title.lower())
    # A second window comes from the guest image, and one drop-down answers twice.
    line(first, 'terminal --drop-down --window')
    third = wait_for(lambda: [window for window in windows() if window not in (first, second)],
                     lambda new: len(new) == 2)
    print('Taiji shells moved, kept their folders and opened tabs, windows and Explorer from the guest', flush=True)
    return taiji, third


if len(sys.argv) > 1 and sys.argv[1] == '--inside':
    home = sys.argv[2]
    guest = Path(home, 'lib/taiji/root')
    manager = sp.Popen(['xfwm4', '--compositor=off'], stderr=sp.DEVNULL)
    try:
        wait_for(lambda: run('xprop', '-root', '_NET_SUPPORTING_WM_CHECK'), lambda text: '0x' in text)
        check()
    finally:
        for folder in Path('/proc').glob('[0-9]*'):
            try:
                if os.readlink(folder / 'exe').startswith(home + '/lib/taiji/host/'):
                    os.kill(int(folder.name), 15)
            except OSError:
                continue
        manager.terminate()
        manager.wait(timeout=5)
else:
    with tempfile.TemporaryDirectory() as folder:
        home = str(Path(folder).resolve())
        run('python3', '-B', TAIJI / 'tools/image.py', '--install', home)
        if len(sys.argv) > 1:
            shutil.copy(sys.argv[1], Path(home, 'lib/taiji/root/bin/terminal.zx'))
            host = Path(home, 'lib/taiji/host')
            for file in [host / 'ziran-run', *host.glob('zx-*.so')]:
                if (SDK / 'build' / file.name).exists():
                    shutil.copy(SDK / 'build' / file.name, file)
        config = Path(home, 'terminal/config')
        config.parent.mkdir()
        config.write_text('shortcut_detach=Ctrl+Shift+U\nshortcut_folder=Ctrl+Shift+E\nconfirm_close=false\ndropdown_keep_open=true\n')
        env = dict(os.environ, HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home, XDG_RUNTIME_DIR=home,
                   PYTHONPATH=site.getusersitepackages(), NO_AT_BRIDGE='1')
        for name in 'TAIJI_ROOT', 'TAIJI_DIRECTORY', 'DESKTOP_STARTUP_ID', 'XDG_CURRENT_DESKTOP':
            env.pop(name, None)
        result = sp.run(['dbus-run-session', '--', sys.executable, __file__, '--inside', home], env=env,
                        stderr=sp.PIPE, text=True, timeout=100)
        if result.returncode:
            sys.exit(result.stderr[-3000:])
