"""Check independent settings startup, interactive edits and persistent state."""
import os
from pathlib import Path
import subprocess as sp
import tempfile
import time


def keys(*names):
    for name in names:
        sp.check_call(['xdotool', 'key', '--delay', '35', name])
        time.sleep(.15)


def text(value):
    keys('ctrl+a')
    sp.check_call(['xdotool', 'type', '--delay', '35', value])
    time.sleep(.25)


def wait_for_setting(expected):
    deadline = time.monotonic() + 3
    while time.monotonic() < deadline:
        if expected in config.read_text().splitlines():
            return
        time.sleep(.05)
    raise AssertionError((expected, config.read_text()))


def run(args, title, standalone):
    with sp.Popen(['build/terminal', *args]) as app:
        try:
            win = sp.check_output(['timeout', '5', 'xdotool', 'search', '--sync',
                                   '--onlyvisible', '--name', f'^{title}$'], text=True).split()[0]
            sp.check_call(['xdotool', 'windowfocus', '--sync', win])
            time.sleep(.45)
            if standalone:
                assert not Path(f'/proc/{app.pid}/task/{app.pid}/children').read_text().strip()
                assert not Path(home, 'started').exists()
                text('initial title')
                keys('Return')
                text('Custom')
                keys('Return')
                wait_for_setting('initial_title=Custom')
                text('show toolbar')
                keys('Return')
                wait_for_setting('show_toolbar=true')
                keys('Escape')
            else:
                keys('alt+e', 'End', 'Return')
                text('initial title')
                keys('Return')
                text('Revised')
                keys('Return', 'Escape')
                actual = sp.check_output(['xdotool', 'getwindowname', win], text=True).strip()
                assert actual == 'Revised', (actual, config.read_text())
                keys('ctrl+shift+q')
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
    config.write_text('# Keep my comment\nunknown=preserved\n')
    run(['--preferences', '-e', 'touch started'], 'Terminal Preferences', True)
    run([], 'Custom', False)
    assert config.read_text().startswith('# Keep my comment\nunknown=preserved\n')
    print('Standalone and in-window preferences saved, preserved unrelated settings')
