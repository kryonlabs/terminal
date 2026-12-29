"""Compare Find navigation using text selected by each real terminal."""
import os
from pathlib import Path
import subprocess as sp
import tempfile
import time


def keys(*names):
    for name in names:
        sp.check_call(['xdotool', 'key', '--delay', '35', name])
        time.sleep(.22)


def check(program, steps, query='NeEdLe'):
    with sp.Popen([program, '--disable-server', '-T', 'Lookup', '--working-directory', home,
                   '-x', 'sh', '-c', 'cat rows; stty raw -echo; cat >received']) as app:
        try:
            win = sp.check_output(['timeout', '5', 'xdotool', 'search', '--sync',
                                   '--onlyvisible', '--name', '^Lookup$'], text=True).split()[0]
            sp.check_call(['xdotool', 'windowfocus', '--sync', win])
            time.sleep(.5)
            keys('ctrl+shift+f')
            if program == 'xfce4-terminal':
                windows = sp.check_output(['xdotool', 'search', '--onlyvisible', '--name', '.'],
                                          text=True).split()
                other = [w for w in windows if w != win]
                assert len(other) == 1, windows
                sp.check_call(['xdotool', 'windowfocus', '--sync', other[0]])
            sp.check_call(['xdotool', 'type', '--delay', '35', query])
            time.sleep(.25)
            keys(*steps, 'Escape')
            sp.check_call(['xdotool', 'windowfocus', '--sync', win])
            keys('ctrl+shift+c')
            match, end = '', time.monotonic() + 6
            while not match and time.monotonic() < end:
                time.sleep(.05)
                match = sp.run(['timeout', '3', 'xclip', '-selection', 'clipboard', '-o'],
                               capture_output=True, text=True).stdout
            assert Path(home, 'received').read_bytes() == b'', Path(home, 'received').read_bytes()
            print(program, steps, match, flush=True)
            return match
        finally:
            app.terminate()
            app.wait(timeout=3)


with tempfile.TemporaryDirectory() as home:
    os.environ.update(HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home,
                      ZX_NAMESPACE_ROOT=home, SHELL='/bin/sh', LC_ALL='C.UTF-8')
    Path(home, 'rows').write_text('needle\n' + 'line\n' * 50 + 'Needle\nNEEDLE\n')
    for steps, expected in [(('Return',), 'NEEDLE'), (('Return', 'alt+p'), 'Needle'),
                            (('Return', 'alt+n'), 'needle')]:
        for program in ['xfce4-terminal', 'build/terminal']:
            assert check(program, steps) == expected, (program, steps, expected)

    Path(home, 'rows').write_text('x' * 76 + ' WrappedNeedle\n' + 'line\n' * 50)
    for program in ['xfce4-terminal', 'build/terminal']:
        assert check(program, ('Return',), 'wrappedneedle') == 'WrappedNeedle'
    assert check('build/terminal', ('alt+r', 'Return'), 'Wrap[a-z]+Needle$') == 'WrappedNeedle'

    Path(home, 'rows').write_text('needle NeedLE needleX NEEDLE\n界 😀 foo42\n')
    for query, steps, expected in [
            ('needle', ('Return', 'alt+p', 'alt+p'), 'NeedLE'),
            ('needle', ('alt+w', 'Return', 'alt+p'), 'NeedLE'),
            ('NeedLE', ('alt+c', 'Return'), 'NeedLE'),
            ('needle', ('alt+a', 'Return', 'alt+n'), 'NEEDLE'),
            ('FOO[0-9]+$', ('alt+r', 'Return'), 'foo42')]:
        assert check('build/terminal', steps, query) == expected, (steps, expected)
