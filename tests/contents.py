"""Save the active screen and retained history through the Terminal menu."""
import os
from pathlib import Path
import subprocess as sp
import tempfile
import time


def keys(*names):
    for name in names:
        sp.check_call(['xdotool', 'key', '--delay', '35', name])
        time.sleep(.12)


with tempfile.TemporaryDirectory() as home:
    os.environ.update(HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home,
                      ZX_NAMESPACE_ROOT=home, SHELL='/bin/sh')
    target = Path(home) / 'log'
    existing = Path(home) / 'old'
    existing.write_text('untouched')
    rows = [f'{i} café 界 ' + 'a' * 40 for i in range(500)]
    source = Path(home) / 'source'
    source.write_text('\n'.join(rows) + '\n')
    with sp.Popen(['build/terminal', '-T', 'Export', '-H', '-x', 'cat', str(source)]) as app:
        try:
            win = sp.check_output(['timeout', '5', 'xdotool', 'search', '--sync',
                                   '--onlyvisible', '--name', '^Export$'], text=True).split()[0]
            sp.check_call(['xdotool', 'windowfocus', '--sync', win])
            time.sleep(.7)
            keys('alt+t', 'Down', 'Return', 'slash', 'o', 'l', 'd', 'Return')
            assert existing.read_text() == 'untouched'
            keys('ctrl+a', 'slash', 'l', 'o', 'g', 'Return')
            for _ in range(30):
                if target.exists():
                    break
                time.sleep(.1)
            assert target.exists(), list(Path(home).iterdir())
            actual = target.read_text().rstrip('\n').splitlines()
            assert actual == rows, (len(actual), actual[:1], actual[-1:])
            assert existing.read_text() == 'untouched'
            print('Saved 500 Unicode rows, preserved existing destination')
            keys('ctrl+shift+q')
            assert app.wait(timeout=4) == 0
        finally:
            if app.poll() is None:
                app.terminate()
                app.wait(timeout=3)
