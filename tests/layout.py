"""Check PTY size with different tab edges and select by position on Xvfb."""
import os
from pathlib import Path
import subprocess as sp
import tempfile
import time


def xdo(*args):
    text = sp.check_output(['xdotool', *args], text=True).strip()
    time.sleep(.15)
    return text


def check(program, edge='', slim=False):
    args = [program, '--disable-server']
    if edge:
        args += ['--tab-position', edge, '--slim-tabs', str(slim).lower(),
                 '-T', 'One', '--tab']
    args += ['-T', 'Two', '--working-directory', home, '-x', 'sh', '-c',
             'sleep .55; stty size >part; mv part size; sleep 10']
    with sp.Popen(args) as app:
        try:
            win = sp.check_output(['timeout', '5', 'xdotool', 'search', '--sync',
                                   '--onlyvisible', '--name', '^Two$'], text=True).split()[0]
            xdo('windowfocus', '--sync', win)
            deadline = time.monotonic() + 8
            while not size.exists() and time.monotonic() < deadline:
                time.sleep(.1)
            grid = size.read_text().strip()
            size.unlink()
            bounds = dict(row.split('=') for row in xdo('getwindowgeometry', '--shell', win).splitlines())
            w, h = int(bounds['WIDTH']), int(bounds['HEIGHT'])
            print(program, edge, 'slim' if slim else '', w, h, grid, flush=True)
            assert grid == ('28 91' if edge else '24 80'), grid
            if edge:
                x = w - 136 if edge == 'right' else 20
                y = h - 13 if edge == 'bottom' else 40
                xdo('mousemove', '--window', win, str(x), str(y), 'click', '1')
                assert xdo('getwindowname', win) == 'One', (edge, x, y)
                if edge in ('right', 'left'):
                    time.sleep(.3)
                    xdo('mousedown', '1', 'sleep', '.1', 'mousemove', '--window', win,
                        str(x), '75', 'sleep', '.15', 'mouseup', '1')
                    xdo('key', 'alt+1')
                    assert xdo('getwindowname', win) == 'Two', edge
        finally:
            app.terminate()
            app.wait(timeout=3)


with tempfile.TemporaryDirectory() as home:
    os.environ.update(HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home,
                      ZX_NAMESPACE_ROOT=home, SHELL='/bin/sh')
    size = Path(home, 'size')
    check('xfce4-terminal')
    check('build/terminal')
    config = Path(home, 'terminal/config')
    config.parent.mkdir(exist_ok=True)
    config.write_text('default_geometry=91x28\n')
    for edge in ['top', 'bottom', 'left', 'right']:
        check('build/terminal', edge, edge in ('bottom', 'right'))
