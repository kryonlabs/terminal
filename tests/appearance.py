"""Query client geometry, PTY size and task switcher artwork on a private display."""
import os
from pathlib import Path
import subprocess as sp
import tempfile
import time
from Xlib import display, X


def check(program, geometry, icon, custom):
    with sp.Popen([program, '--disable-server', '--hide-menubar', '-T', 'Geometry',
                   '--geometry', geometry, *icon, '--working-directory', home,
                   '-x', 'sh', '-c', 'sleep .6; stty size >size; sleep 12']) as app:
        try:
            win = sp.check_output(['timeout', '5', 'xdotool', 'search', '--sync',
                                   '--onlyvisible', '--name', '^Geometry$'], text=True).split()[0]
            deadline = time.monotonic() + 3
            while not size.exists() and time.monotonic() < deadline:
                time.sleep(.1)
            dimensions = size.read_text().strip()
            size.unlink()
            d = display.Display()
            try:
                screen = d.screen()
                w = d.create_resource_object('window', int(win))
                g = w.get_geometry()
                prop = w.get_full_property(d.intern_atom('_NET_WM_ICON'), X.AnyPropertyType)
                pixels = [] if prop is None else prop.value
                print(program, geometry, dimensions, (g.x, g.y, g.width, g.height),
                      'icon', len(pixels), flush=True)
                assert dimensions == '24 80', dimensions
                expected = (37, 53) if custom else (screen.width_in_pixels - g.width - 29,
                                                   screen.height_in_pixels - g.height - 36)
                assert (g.x, g.y) == expected, (g.x, g.y, expected)
                assert len(pixels) > 2 and len(pixels) >= 2 + pixels[0] * pixels[1]
                if custom:
                    assert 0xff1f54d2 in pixels, hex(pixels[2])
                else:
                    assert len(set(pixels[2:])) > 10
            finally:
                d.close()
        finally:
            if app.poll() is None:
                app.terminate()
                app.wait(timeout=3)


with tempfile.TemporaryDirectory() as home:
    os.environ.update(HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home,
                      ZX_NAMESPACE_ROOT='/', SHELL='/bin/sh')
    image = Path(home, 'icon.svg')
    image.write_text('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32">'
                     '<rect width="32" height="32" fill="#1f54d2"/></svg>')
    size = Path(home, 'size')
    for program in ['xfce4-terminal', 'build/terminal']:
        check(program, '80x24+37+53', ['-I', str(image)], True)
        check(program, '80x24-29-36', ['--icon=folder'], False)
