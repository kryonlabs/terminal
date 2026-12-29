"""Check that Taiji options reach only the guest root and the current display."""
import os
from pathlib import Path
import shutil
import subprocess as sp
import tempfile
import time
from Xlib import display, X

taiji = Path('../../taijios/taiji').resolve()
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf'


def picture(path, color):
    path.write_text('P3 8 8 255\n' + (color + '\n') * 64)


def pixels(options, env):
    """Return how many pixels are red and blue in the first screen of a tab."""
    with sp.Popen(['build/terminal', '--title', 'Files', '--background-opacity=0', *options], env=env) as app:
        try:
            window = sp.check_output(['timeout', '5', 'xdotool', 'search', '--sync', '--onlyvisible',
                                      '--name', '^Files$'], text=True).split()[0]
            time.sleep(.6)
            d = display.Display()
            try:
                w = d.create_resource_object('window', int(window))
                size = w.get_geometry()
                data = w.get_image(0, 0, size.width, size.height, X.ZPixmap, 0xffffffff).data
                words = memoryview(data).cast('I').tolist()
                words = [word & 0xffffff for word in words]
                return tuple(words.count(color) for color in [0xff0000, 0x0000ff])
            finally:
                d.close()
        finally:
            app.terminate()
            app.wait(timeout=3)


def refused(options, env, reason):
    run = sp.run(['build/terminal', *options], env=env, capture_output=True, text=True, timeout=5)
    assert run.returncode == 1 and reason in run.stderr, (options, run)


with tempfile.TemporaryDirectory() as home:
    root = Path(home, 'root')
    shutil.copytree(taiji / 'root', root, symlinks=True)
    guest = root / 'home'
    picture(guest / 'red.ppm', '255 0 0')
    picture(Path(home, 'blue.ppm'), '0 0 255')
    shutil.copy(FONT, guest / 'mono.ttf')
    (guest / 'image').symlink_to(Path(home, 'blue.ppm'))
    (guest / 'folder').symlink_to(home)
    (guest / 'font').symlink_to(FONT)
    config = Path(home, 'terminal/config')
    config.parent.mkdir()
    env = dict(os.environ, HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home, SHELL='/bin/sh',
               ZX_NAMESPACE_ROOT='/')
    host = str(Path(home, 'blue.ppm'))
    red, blue = pixels(['--background-image', host], env)
    assert blue > 50000 and not red, (red, blue)
    env.update(SHELL=str(taiji / 'build/taiji'), TAIJI_ROOT=str(root), TAIJI_DIRECTORY='/home',
               ZX_NAMESPACE_ROOT=str(root), ZX_NAMESPACE_HOME='/home')
    red, blue = pixels(['--background-image', '/home/red.ppm', '--font', '/home/mono.ttf'], env)
    assert red > 50000 and not blue, (red, blue)
    for path in [host, '/home/image', '/home/folder/blue.ppm', '/../blue.ppm', '/home/../../blue.ppm',
                 '../blue.ppm', '/home']:
        red, blue = pixels(['--background-image=' + path], env)
        assert not blue and not red, (path, red, blue)
    # The shared desktop profile names host files. The guest keeps its own.
    config.write_text(f'background_image={host}\nterminal_font={FONT}\n')
    red, blue = pixels([], env)
    assert not blue and not red, (red, blue)
    config.write_text(f'taiji_background_image=/home/red.ppm\nbackground_image={host}\n')
    red, blue = pixels([], env)
    assert red > 50000 and not blue, (red, blue)
    print('Background images stay inside the guest root, without links or parent folders')
    config.unlink()
    for path in [FONT, '/home/font', '/home/../../../..' + FONT, '/home']:
        refused(['--font', path], env, 'Could not measure')
    print('Font files stay inside the guest root')
    for options in [['--display', ':987'], ['--default-display=:987'],
                    ['--display=' + env['DISPLAY'], '--tab', '--display='],
                    ['-H-display=:987']]:
        refused(options, env, 'must name the current display')
    print('Taiji windows stay on the current display')
