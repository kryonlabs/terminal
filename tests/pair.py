"""Open Xfce Terminal and Kryon Terminal with matching settings on a private display."""
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
import os
from pathlib import Path
import shlex
import signal
import subprocess as sp
import sys
import tempfile
import time
from Xlib import X, display

XFCE, KRYON = 'xfce4-terminal', 'build/terminal'
COLUMNS, ROWS = 40, 12


def wait_for(read, accept, seconds=6):
    end = time.monotonic() + seconds
    while not accept(value := read()):
        assert time.monotonic() < end, value
        time.sleep(.05)
    return value


def xdo(*words):
    sp.run(['xdotool', *map(str, words)], check=True, timeout=8)


def primary():
    return sp.run(['xclip', '-selection', 'primary', '-o', '-target', 'UTF8_STRING'],
                  capture_output=True, timeout=3).stdout.decode()


def xfconf(channel, values):
    """Settings that xfconfd reads when it starts, as {name: value}."""
    def property_line(name, value):
        kind = 'bool' if isinstance(value, bool) else type(value).__name__
        kind = {'str': 'string', 'float': 'double'}.get(kind, kind)
        text = str(value).lower() if kind == 'bool' else str(value).replace('&', '&amp;')
        *folders, name = name.strip('/').split('/')
        opened = ''.join(f'<property name="{folder}" type="empty">' for folder in folders)
        return (opened + f'<property name="{name}" type="{kind}" value="{text}"/>'
                + '</property>' * len(folders))

    return (f'<?xml version="1.0" encoding="UTF-8"?>\n<channel name="{channel}" version="1.0">\n'
            + '\n'.join(property_line(*item) for item in values.items()) + '\n</channel>\n')


def run_groups(file, groups, size='1000x700'):
    """Run each group in FILE on its own private display, three at a time."""
    names = {group.__name__: group for group in groups}
    if sys.argv[1:2] == ['--group']:
        names[sys.argv[2]]()
        return
    chosen, failed = sys.argv[1:] or list(names), []
    with ThreadPoolExecutor(3) as pool:
        for name, run in zip(chosen, pool.map(lambda name: sp.run(
                ['xvfb-run', '-a', '-s', f'-screen 0 {size}x24', sys.executable, file, '--group', name],
                stdout=sp.PIPE, stderr=sp.STDOUT, text=True), chosen)):
            print(run.stdout.strip() if run.returncode else '\n'.join(
                line for line in run.stdout.splitlines() if line.startswith('✓')), flush=True)
            if run.returncode:
                failed.append(name)
    sys.exit(f'Failed: {", ".join(failed)}' if failed else 0)


def passed(*words):
    print('✓', *words, flush=True)


class Terminal:
    """One window without bars. XFCE and KRYON hold the settings of each program."""

    def __init__(self, program, script, kryon=None, xfce=None, options=(), xsettings=None,
                 environment=None, focus=True, title='Pair', plain=True, bus=True,
                 more=()):
        self.program = program
        self.folder = tempfile.TemporaryDirectory(prefix='terminal-pair-')
        home = self.home = Path(self.folder.name)
        env = dict(os.environ, HOME=str(home), XDG_CONFIG_HOME=str(home), XDG_STATE_HOME=str(home),
                   ZX_NAMESPACE_ROOT='/', SHELL='/bin/sh', LC_ALL='C.UTF-8', NO_AT_BRIDGE='1',
                   **(environment or {}))
        if bus:
            env.pop('DBUS_SESSION_BUS_ADDRESS', None)
        settings = home / 'xfce4/xfconf/xfce-perchannel-xml'
        settings.mkdir(parents=True)
        bare = {'misc-menubar-default': False, 'scrolling-bar': 'TERMINAL_SCROLLBAR_NONE'}
        (settings / 'xfce4-terminal.xml').write_text(
            xfconf('xfce4-terminal', {**(bare if plain else {}), **(xfce or {})}))
        (settings / 'xsettings.xml').write_text(xfconf('xsettings', xsettings or {}))
        (home / 'terminal').mkdir()
        lines = {**({'show_menubar': 'false', 'scrollbar': 'hidden'} if plain else {}),
                 **(kryon or {})}
        self.config = home / 'terminal/config'
        self.config.write_text(''.join(f'{key}={value}\n' for key, value in lines.items()))
        command = [program, '--disable-server', '-T', title, f'--geometry={COLUMNS}x{ROWS}+60+60',
                   *options, '--working-directory', str(home)]
        if script:
            command += ['-e', f'sh -c {shlex.quote(script)}'] if more else ['-x', 'sh', '-c', script]
        command += more
        # Xfce always has its settings daemon. Kryon only needs one to read xsettings.
        wrapper = ['dbus-run-session', '--'] if bus else []
        if program == KRYON and xsettings:
            wrapper += ['sh', '-c', 'xfconf-query -c xsettings -l >/dev/null; exec "$@"', 'sh']
        self.process = sp.Popen([*wrapper, *command], env=env, stderr=sp.DEVNULL, start_new_session=True)
        try:
            self.window = wait_for(
                lambda: sp.run(['xdotool', 'search', '--onlyvisible', '--name', f'^{title}'],
                               capture_output=True, text=True).stdout.split(), bool, 12)[-1]
            self.display = display.Display()
            self.client = self.display.create_resource_object('window', int(self.window))
            time.sleep(.6)
            if focus:
                xdo('windowfocus', '--sync', self.window)
                time.sleep(.25)
        except BaseException:
            self.close()
            raise

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.display.close()
        self.close()

    def close(self):
        # Every process of the window ends, so the next search cannot find it.
        group, end = self.process.pid, time.monotonic() + 5
        kind = signal.SIGTERM
        while True:
            try:
                os.killpg(group, kind)
            except ProcessLookupError:
                break
            self.process.poll()
            time.sleep(.05)
            kind = 0 if time.monotonic() < end else signal.SIGKILL
        self.folder.cleanup()

    @property
    def size(self):
        geometry = self.client.get_geometry()
        return geometry.width, geometry.height

    @property
    def origin(self):
        """Where the first cell starts."""
        return (1, 1) if self.program == XFCE else (6, 4)

    @property
    def cell(self):
        width, height = self.size
        around = 2 if self.program == XFCE else 8
        return (width - around) / COLUMNS, (height - around) / ROWS

    def center(self, column, row):
        (x, y), (width, height) = self.origin, self.cell
        return int(x + (column + .5) * width), int(y + (row + .5) * height)

    def pixels(self):
        """The window's rows of (red, green, blue)."""
        width, height = self.size
        data = self.client.get_image(0, 0, width, height, X.ZPixmap, 0xffffffff).data
        stride = len(data) // height
        return [[(row[x + 2], row[x + 1], row[x]) for x in range(0, width * 4, 4)]
                for row in (data[y * stride:(y + 1) * stride] for y in range(height))]

    def colors(self, least=60):
        """Every color that fills more than a few pixels, without the most common one."""
        counts = Counter(color for row in self.pixels() for color in row)
        background = counts.most_common(1)[0][0]
        return background, {color for color, count in counts.items()
                            if count >= least and color != background}

    def at_cell(self, column, row):
        """Move the pointer to the middle of a cell."""
        xdo('mousemove', '--window', self.window, *self.center(column, row))
        time.sleep(.1)
