"""Compare how preferences change the look and the text handling in Xfce and Kryon Terminal.

Every group runs on its own private display. Name groups to run only those.
"""
import colorsys
import os
from pathlib import Path
import subprocess as sp
import tempfile
import time
import cairo
from Xlib import X, Xatom, display
from pair import COLUMNS, KRYON, ROWS, XFCE, Terminal, passed, primary, run_groups, wait_for, xdo

WAIT = '; sleep 30'
BLOCK = '█' * 8


# Kryon Terminal starts with other colors than Xfce.
PALETTE = {'palette': ','.join('#' + color for color in (
    '000000 aa0000 00aa00 aa5500 0000aa aa00aa 00aaaa aaaaaa '
    '555555 ff5555 55ff55 ffff55 5555ff ff55ff 55ffff ffffff').split())}


def both(observe, script, kryon, xfce, **options):
    """What both programs show, which must be the same."""
    seen = []
    for program in (XFCE, KRYON):
        with Terminal(program, script, kryon, xfce, **options) as window:
            seen.append(observe(window))
    assert seen[0] == seen[1], (kryon, *seen)
    return seen[1]


def rgb(text):
    return tuple(int(text[i:i + 2], 16) for i in (1, 3, 5))


def bold():
    script = rf"printf '\033[?25l\033[1;31m{BLOCK}\033[0m\n\033[1m{BLOCK}\033[0m\n'" + WAIT
    look = lambda window: window.colors()[1]
    bright, white = rgb('#ff5555'), rgb('#ffffff')
    assert both(look, script, PALETTE, {}) == {bright, white}
    assert both(look, script, {**PALETTE, 'bold_is_bright': 'false'},
                {'color-bold-is-bright': False}) == {rgb('#aa0000'), white}
    assert both(look, script, {**PALETTE, 'bold_color': '#123456'},
                {'color-bold': '#123456', 'color-bold-use-default': False}
                ) == {bright, rgb('#123456')}
    passed('Bold text is bright, plain or in its own color')


def boxes():
    codes = [*range(0x2500, 0x25a0), *range(0x1fb00, 0x1fb3c)]
    lines = [''.join(map(chr, codes[at:at + COLUMNS])) for at in range(0, len(codes), COLUMNS)]
    script = r"printf '\033[?25l" + r'\r\n'.join(lines) + "'" + WAIT

    def look(window):
        """The brightness of every pixel of every character."""
        rows, (left, top) = window.pixels(), window.origin
        width, height = map(int, window.cell)
        return [[rows[top + index // COLUMNS * height + y][left + index % COLUMNS * width + x][0]
                 for y in range(height) for x in range(width)] for index in range(len(codes))]

    for wide, high in (('1', '1'), ('1.5', '1.3'), ('2', '1')):
        seen = []
        for program in (XFCE, KRYON):
            with Terminal(program, script, {'cell_width_scale': wide, 'cell_height_scale': high},
                          {'cell-width-scale': float(wide), 'cell-height-scale': float(high)}
                          ) as window:
                seen.append(look(window))
        off = {chr(code): round(sum(abs(a - b) for a, b in zip(x, y)) / 255 / len(x), 3)
               for code, x, y in zip(codes, *seen)}
        worst = dict(sorted(off.items(), key=lambda item: -item[1])[:6])
        passed(f'Cells of {wide} by {high}: {sum(not value for value in off.values())} of '
              f'{len(codes)} characters are identical; the others differ by', worst)
        # Only curves, half lines and dashes round in another way.
        assert sum(not value for value in off.values()) > 180 and max(off.values()) < .1, worst


STYLES = {'faint': '2;31', 'underline': '4', 'double': '21', 'dotted': '4:4',
          'dashed': '4:5', 'own color': '4;58;2;255;0;255', 'own entry': '4;58;5;2',
          'curly': '4:3', 'below': '0', 'overline': '53', 'strikethrough': '9', 'all lines': '4;9;53', 'link': None}


def different(expected, actual, limit=0):
    return [(y, x, a, b) for y, pair in enumerate(zip(expected, actual))
            for x, (a, b) in enumerate(zip(*pair))
            if max(abs(i - j) for i, j in zip(a, b)) > limit]


def styles():
    """Every line below, over and through text, at three sizes."""
    text = ''.join((f'\\033[{code}m' if code else r'\033]8;;http://a.b/\033\\')
                   + ('█' * 3 if name == 'faint' else ' ' * 3)
                   + (r'\033[m' if code else r'\033]8;;\033\\') + r'\r\n'
                   for name, code in STYLES.items())
    script = f"printf '\\033[?25l{text[:-4]}'" + WAIT

    def look(window):
        rows, (left, top) = window.pixels(), window.origin
        width, height = round(window.cell[0]), round(window.cell[1] * ROWS / len(STYLES))
        # Xfce draws a wave one pixel lower, partly into the next row.
        lower = lambda name: name == 'curly' and window.program == XFCE
        return {name: [row[left:left + 3 * width] for row in
                       rows[top + index * height + lower(name):][:height]]
                for index, name in enumerate(STYLES)}

    for points in (9, 12, 20):
        seen = []
        for program in (XFCE, KRYON):
            with Terminal(program, script, {**PALETTE, 'font_size': f'{points * 4 / 3:.2f}'},
                          {'font-use-system': False, 'font-name': f'Monospace {points}'},
                          options=[f'--geometry={COLUMNS}x{len(STYLES)}+10+10']) as window:
                seen.append(look(window))
        for name in STYLES.keys() - {'below'}:
            expected, actual = seen[0][name], seen[1][name]
            if name == 'curly':
                # Its soft edges depend on a part of a pixel, but not how much is drawn.
                totals = [sum(color[0] for row in rows for color in row) for rows in (expected, actual)]
                assert abs(totals[0] / totals[1] - 1) < .05, (points, totals)
            else:
                # Xfce rounds an underline's own color.
                wrong = different(expected, actual, 8 if name == 'own color' else 0)
                assert not wrong, (points, name, wrong[:5])
    passed('Faint text and', len(STYLES) - 2, 'kinds of lines look the same at three sizes')


def cursor():
    script = rf"printf '{BLOCK}\r'" + WAIT
    look = lambda window: window.colors()[1]
    colors = {'color-cursor': '#ff8800', 'color-cursor-use-default': False}
    # A block cursor over a full block shows only the color of the text.
    assert both(look, script, {'terminal_cursor': '#ff8800', 'cursor_blink': 'false'}, colors
                ) == {rgb('#ffffff')}
    assert both(look, script, {'terminal_cursor': '#ff8800', 'cursor_foreground': '#00ff88',
                               'cursor_blink': 'false'},
                {**colors, 'color-cursor-foreground': '#00ff88'}
                ) == {rgb('#ffffff'), rgb('#00ff88')}
    passed('The text under the cursor has its own color')


def cells():
    size = lambda window: window.cell
    plain = both(size, 'sleep 30', {}, {})
    wide = both(size, 'sleep 30', {'cell_width_scale': '1.5', 'cell_height_scale': '1.3'},
                {'cell-width-scale': 1.5, 'cell-height-scale': 1.3})
    assert wide[0] == plain[0] * 1.5 and wide[1] > plain[1], (plain, wide)
    large = both(size, 'sleep 30', {'use_system_font': 'true'}, {'font-use-system': True},
                 xsettings={'/Gtk/MonospaceFontName': 'Monospace 20'})
    assert large[0] > plain[0] * 1.5, (plain, large)
    passed(f'Cells of {plain} grow to {wide}, and to {large} with the desktop font')


def blinking():
    script = rf"printf '\033[?25l\033[5m{BLOCK}\033[0m'" + WAIT

    def states(window):
        seen = []
        for _ in range(16):
            seen.append(bool(window.colors()[1]))
            time.sleep(.1)
        return set(seen)

    def look(window):
        focused = states(window)
        sp.run(['xdotool', 'windowfocus', '--sync', str(other.id)], check=True, timeout=5)
        time.sleep(.3)
        return focused, states(window)

    own = display.Display()
    other = own.screen().root.create_window(0, 0, 10, 10, 0, X.CopyFromParent)
    other.map()
    own.sync()
    blinks, stays = {True, False}, {True}
    for mode, expected in (('always', (blinks, blinks)), ('never', (stays, stays)),
                           ('focused', (blinks, stays)), ('unfocused', (stays, blinks))):
        name = 'TERMINAL_TEXT_BLINK_MODE_' + mode.upper()
        assert both(look, script, {'text_blink': mode}, {'text-blink-mode': name}) == expected, mode
    passed('Text blinks always, never, or by focus')


def words():
    line = 'x a-b,c.d/e?f%%g&h#i:j_k=l+m@n~o;p!q x'

    def look(window):
        window.at_cell(8, 0)
        xdo('click', '--repeat', '2', '--delay', '70', '1')
        return wait_for(primary, bool)

    script = f"printf '{line}'" + WAIT
    whole = both(look, script, {}, {})
    dash = both(look, script, {'word_characters': '.'}, {'word-chars': '.'})
    passed(f'A double-click takes {whole!r}, and {dash!r} with fewer marks')
    assert len(whole) > len(dash) == 3


def rewrap():
    def look(window):
        width, height = window.size
        step = window.cell[0]

        def text():
            xdo('key', 'ctrl+shift+a')
            time.sleep(.3)
            return primary().split()

        seen = [text()]
        for size in (width - round(20 * step), width):
            xdo('windowsize', '--sync', window.window, round(size), height)
            time.sleep(.6)
            seen.append(text())
        return seen

    line = 'abcdefghij' * 3
    script = f"printf '{line}'" + WAIT
    assert both(look, script, {}, {}) == [[line]] * 3
    cut = []
    for program in (XFCE, KRYON):
        with Terminal(program, script, {'rewrap': 'false'}, {'misc-rewrap-on-resize': False}
                      ) as window:
            cut.append(look(window))
    # Known difference: Xfce brings the text back in a wider window.
    assert cut == [[[line]] * 3, [[line], [line[:20]], [line[:20]]]], cut
    passed('Lines wrap again at a new width, or are cut')


def images():
    # Four quarters of 60x40 in different colors.
    surface = cairo.ImageSurface(cairo.FORMAT_RGB24, 60, 40)
    draw = cairo.Context(surface)
    for index, color in enumerate(((1, 0, 0), (0, 1, 0), (0, 0, 1), (1, 1, 0))):
        draw.set_source_rgb(*color)
        draw.rectangle(index % 2 * 30, index // 2 * 20, 30, 20)
        draw.fill()
    with tempfile.TemporaryDirectory() as folder:
        image = Path(folder, 'image.png')
        surface.write_to_png(str(image))

        def look(window):
            """The colors of a grid of points. The windows differ by six pixels."""
            rows, (width, height) = window.pixels(), window.size
            if style == 'tiled':
                return [[rows[y][x] for x in range(5, 390, 10)] for y in range(5, 220, 10)]
            return [[rows[height * y // 24][width * x // 40] for x in range(1, 40)]
                    for y in range(1, 24)]

        for style in ('tiled', 'centered', 'scaled', 'stretched', 'filled'):
            seen = []
            for program in (XFCE, KRYON):
                with Terminal(program, r"printf '\033[?25l'" + WAIT,
                              {'background_image': image, 'background_image_style': style,
                               'background_opacity': '0', 'terminal_background': '#ffffff'},
                              {'background-mode': 'TERMINAL_BACKGROUND_IMAGE',
                               'background-image-file': str(image), 'color-background': '#ffffff',
                               'background-image-style': 'TERMINAL_BACKGROUND_STYLE_' + style.upper(),
                               'background-image-shading': 0.0}) as window:
                    seen.append(look(window))
            total = len(seen[0]) * len(seen[0][0])
            same = sum(a == b for x, y in zip(*seen) for a, b in zip(x, y))
            colors = {color for row in seen[1] for color in row}
            passed(f'{style}: {same} of {total} points match, {len(colors)} colors')
            assert same >= .9 * total, style
            assert len(colors) >= 4, colors


def theme():
    look = lambda window: window.colors()
    for name in ('Adwaita', 'Adwaita:dark'):
        colors = both(look, rf"printf '\033[?25l{BLOCK}'" + WAIT, {'use_theme_colors': 'true'},
                      {'color-use-theme': True}, environment={'GTK_THEME': name})
        passed(name, 'colors', colors)
    color = '#336699'
    want = colorsys.rgb_to_hsv(*(part / 255 for part in rgb(color)))
    hues = []
    for program in (XFCE, KRYON, KRYON):
        with Terminal(program, 'sleep 30', {'vary_background': 'true', 'terminal_background': color},
                      {'color-background-vary': True, 'color-background': color}) as window:
            hue, saturation, brightness = colorsys.rgb_to_hsv(
                *(part / 255 for part in window.colors()[0]))
        assert abs(brightness - want[2]) < .01, (program, brightness)
        assert want[1] - .21 < saturation < want[1] + .21, (program, saturation)
        hues.append(hue)
    assert abs(hues[1] - hues[2]) > .001, hues
    passed('Tabs vary the hue and keep the brightness')


def transparent():
    screen = display.Display()
    root = screen.screen().root
    settings = tempfile.TemporaryDirectory()
    env = dict(os.environ, HOME=settings.name, XDG_CONFIG_HOME=settings.name, NO_AT_BRIDGE='1')
    manager = sp.Popen(['dbus-run-session', '--', 'sh', '-c',
                        'xfconf-query -c xfwm4 -p /general/use_compositing -n -t bool -s true;'
                        'exec xfwm4'], env=env, stderr=sp.DEVNULL, start_new_session=True)

    def look(window):
        time.sleep(1)
        place = window.client.translate_coords(root, 0, 0)
        # The text stays opaque.
        points = [window.center(*cell) for cell in ((COLUMNS // 2, ROWS // 2), (1, 0))]
        return [tuple(root.get_image(x - place.x, y - place.y, 1, 1, X.ZPixmap, 0xffffffff
                                     ).data[2::-1]) for x, y in points]

    try:
        wait_for(lambda: screen.get_selection_owner(screen.intern_atom('_NET_WM_CM_S0')),
                 lambda owner: owner != X.NONE)
        # A white desktop that lies below every window.
        size = root.get_geometry()
        below = root.create_window(0, 0, size.width, size.height, 0, X.CopyFromParent,
                                   background_pixel=0xffffff)
        below.change_property(screen.intern_atom('_NET_WM_WINDOW_TYPE'), Xatom.ATOM, 32,
                              [screen.intern_atom('_NET_WM_WINDOW_TYPE_DESKTOP')])
        below.map()
        screen.sync()
        time.sleep(.5)
        seen = [None, None]
        script = rf"printf '\033[?25l{BLOCK}'" + WAIT
        for index, program in enumerate((XFCE, KRYON)):
            with Terminal(program, script,
                          {'background_opacity': '60', 'terminal_foreground': '#00ff00'},
                          {'background-mode': 'TERMINAL_BACKGROUND_TRANSPARENT',
                           'background-darkness': 0.6, 'color-foreground': '#00ff00'}) as window:
                seen[index] = look(window)
        for background, text in seen:
            assert all(abs(part - 102) <= 2 for part in background) and text == (0, 255, 0), seen
        passed('The desktop shows through the background, and text stays solid:', seen)
    finally:
        os.killpg(manager.pid, 15)
        manager.wait(timeout=5)
        settings.cleanup()
    # Without a compositing manager both are opaque.
    assert both(lambda window: window.colors()[0], 'sleep 30', {'background_opacity': '60'},
                {'background-mode': 'TERMINAL_BACKGROUND_TRANSPARENT', 'background-darkness': 0.6}
                ) == (0, 0, 0)


groups = [bold, boxes, styles, cursor, cells, blinking, words, rewrap, images, theme, transparent]
run_groups(__file__, groups)
