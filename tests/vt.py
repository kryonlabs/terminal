"""Compare the replies, cursor positions and screens for control sequences in Xfce and Kryon.

The same probe runs in both terminals.
"""
import json
import os
from pathlib import Path
import select
import subprocess as sp
import sys
import termios
import time
import tty

PALETTE = ('000000 aa0000 00aa00 aa5500 0000aa aa00aa 00aaaa aaaaaa '
           '555555 ff5555 55ff55 ffff55 5555ff ff55ff 55ffff ffffff')
# Kryon Terminal also has reverse wrapping, mouse reports of rxvt and line feeds that return.
# It reports the blinking cursor, and other replies for two modes that both ignore. A jump
# over two tab stops leaves two tabs.
KNOWN = {'mode 3', 'mode 12', 'mode 45', 'mode 1015', 'mode 2026', 'ansi mode 20',
         'line feed mode', 'forward tab stops'}
# Sequences with their replies. {} ends with a request for the cursor position.
REPLIES = {
    'cursor report': '\x1b[5;7H\x1b[6n', 'extended cursor report': '\x1b[5;7H\x1b[?6n',
    'status': '\x1b[5n', 'text size': '\x1b[18t',
    'pixel size': '\x1b[14t', 'window state': '\x1b[11t', 'cell size': '\x1b[16t',
    'title report': '\x1b]2;secret\x07\x1b[21t', 'icon report': '\x1b[20t',
    'several colors': '\x1b]4;1;?;2;?\x07', 'two dynamic colors': '\x1b]10;?;?\x1b\\',
    'named color': '\x1b]4;1;red;2;rgb:1111/2222/3333;3;?\x07\x1b]4;1;?;2;?\x07\x1b]104\x07',
    'high entry': '\x1b]4;200;#010203\x07\x1b]4;200;?\x07\x1b]104;200\x07\x1b]4;200;?\x07',
    'own background': '\x1b]11;#102030\x07\x1b]11;?\x07\x1b]111\x07\x1b]11;?\x07',
    'own foreground': '\x1b]10;#102030\x07\x1b]10;?\x07\x1b]110\x07\x1b]10;?\x07',
    'own cursor color': '\x1b]12;#102030\x07\x1b]12;?\x07\x1b]112\x07\x1b]12;?\x07',
    'wrong color': '\x1b]4;1;nothing\x07\x1b]4;1;?\x07', 'capability': '\x1bP+q544e\x1b\\',
    'foreground': '\x1b]10;?\x1b\\', 'background': '\x1b]11;?\x07', 'cursor color': '\x1b]12;?\x07',
    'palette entry': '\x1b]4;1;?\x07', 'cube entry': '\x1b]4;100;?\x07', 'gray entry': '\x1b]4;240;?\x07',
    'changed entry': '\x1b]4;1;#123456\x07\x1b]4;1;?\x07', 'reset entry': '\x1b]4;1;#123456\x07\x1b]104;1\x07\x1b]4;1;?\x07',
    'cursor style': '\x1b[4 q\x1bP$q q\x1b\\', 'margins': '\x1b[3;9r\x1bP$qr\x1b\\',
    **{f'saved {name}': f'{on}\x1b7{off}\x1b8{ask}' for name, on, off, ask in (
        ('visibility', '\x1b[?25l', '\x1b[?25h', '\x1b[?25$p'), ('insert mode', '\x1b[4h', '\x1b[4l', '\x1b[4$p'),
        ('reverse screen', '\x1b[?5h', '\x1b[?5l', '\x1b[?5$p'), ('origin mode', '\x1b[?6h', '\x1b[?6l', '\x1b[?6$p'),
        ('wrapping', '\x1b[?7l', '\x1b[?7h', '\x1b[?7$p'),
        ('cursor style', '\x1b[4 q', '\x1b[2 q', '\x1bP$q q\x1b\\'),
        ('attributes', '\x1b[1;2;4:3;53;58;5;2;38;5;200m', '\x1b[m', '\x1bP$qm\x1b\\'))},
    'attributes': '\x1b[1;4;31m\x1bP$qm\x1b\\',
    **{f'mode {mode}': f'\x1b[?{mode}$p' for mode in (
        1, 3, 5, 6, 7, 12, 25, 45, 47, 66, 1000, 1002, 1003, 1004, 1006, 1015, 1047, 1048, 1049,
        2004, 2026, 9999)},
    **{f'ansi mode {mode}': f'\x1b[{mode}$p' for mode in (4, 20)},
    **{f'set mode {mode}': f'\x1b[?{mode}h\x1b[?{mode}$p\x1b[?{mode}l' for mode in (1, 5, 1004, 1006, 2004)},
}
# Sequences that change the screen. The probe adds a cursor report to each.
LINES = ''.join(f'\x1b[{row};1H{chr(96 + row) * 10}' for row in range(1, 13))
SCREENS = {
    'insert lines': LINES + '\x1b[4;3H\x1b[2L', 'delete lines': LINES + '\x1b[4;3H\x1b[3M',
    'insert characters': LINES + '\x1b[4;3H\x1b[4@XY', 'delete characters': LINES + '\x1b[4;3H\x1b[4P',
    'erase characters': LINES + '\x1b[4;3H\x1b[4X', 'erase to the end': LINES + '\x1b[4;3H\x1b[J',
    'erase to the start': LINES + '\x1b[4;3H\x1b[1J', 'erase in line': LINES + '\x1b[4;3H\x1b[K\x1b[5;3H\x1b[1K',
    'scroll up': LINES + '\x1b[2S', 'scroll down': LINES + '\x1b[2T',
    'scroll in margins': LINES + '\x1b[3;6r\x1b[6;1H\n\n\x1b[rend',
    'index': LINES + '\x1b[3;6r\x1b[3;4H\x1bM\x1b[6;4H\x1bD\x1bEnew\x1b[r',
    'origin mode': LINES + '\x1b[3;6r\x1b[?6h\x1b[1;1Htop\x1b[99;1Hlow\x1b[?6l\x1b[r',
    'repeat': 'ab\x1b[5b', 'repeat wide': '漢\x1b[3b', 'alignment': '\x1b#8',
    'tabs': 'a\tb\tc\x1b[Zd', 'own tabs': '\x1b[3g\x1b[1;5H\x1bH\x1b[1;13H\x1bH\ra\tb\tc\td',
    'line drawing': '\x1b(0lqwqk\r\nx x x\r\nmqvqj\x1b(B ok', 'shifted set': '\x1b)0ab\x0eqx\x0fcd',
    'saved cursor': '\x1b[3;5H\x1b7\x1b[8;8Hx\x1b8y', 'saved cursor (ANSI)': '\x1b[3;5H\x1b[s\x1b[8;8Hx\x1b[uy',
    'wrap': 'w' * 45, 'no wrap': '\x1b[?7l' + 'w' * 39 + 'xyz\x1b[?7h',
    'pending wrap': 'w' * 40 + '\rX', 'pending wrap and move': 'w' * 40 + '\x1b[DX',
    'reverse wrap': 'w' * 42 + '\b\b\bX', 'wide at the edge': 'w' * 39 + '漢z',
    'combining': 'e\u0301a\u0308\u0323 \u0915\u094d\u0937', 'emoji': '👩‍👩‍👧 🇵🇾 👍🏽 ☎️|',
    'zero width': 'a\u200bb\u200dc\ufeffd', 'invalid UTF-8': b'a\xffb\xc3(c\xe2\x82d\xf0\x9f\x98',
    'alternate screen': 'main\x1b[?1049halt\x1b[?1049l+', 'alternate screen shown': 'main\x1b[?1049halt',
    'alternate screen (47)': 'main\x1b[?47halt\x1b[?47l+', 'alternate screen (1047)': 'main\x1b[?1047halt\x1b[?1047l+',
    'insert mode': 'abcdef\x1b[1;3H\x1b[4hXY\x1b[4l', 'line feed mode': 'ab\x1b[20hcd\nef\x1b[20l',
    'relative moves': '\x1b[5;5H\x1b[2A\x1b[3C\x1b[1B\x1b[2Dx\x1b[2Ey\x1b[1Fz\x1b[7Gg\x1b[2`h\x1b[4dv',
    'moves at the edges': '\x1b[99;99HX\x1b[99Ay\x1b[99Dz\x1b[1;1H\x1b[5Aq',
    'full reset': LINES + '\x1b[1;31m\x1b[3;6r\x1bcnew', 'soft reset': LINES + '\x1b[3;6r\x1b[?25l\x1b[!pnew',
    'unknown sequences': 'a\x1b[?77;8zb\x1b]777;x;y\x07c\x1bPzz\x1b\\d\x1b_app\x1b\\e\x1b^pm\x1b\\f\x1b[>4;2mg',
    'split sequence': 'a\x1b[\n2Cb', 'cancelled sequence': 'a\x1b[3\x18Cb\x1b[3\x1aCd',
    'backspace and delete': 'abc\b\x7fX', 'bell and null': 'a\x07\x00b', 'vertical tab': 'ab\x0bcd\x0cef',
    'back tab stops': '\x1b[1;30H\x1b[2Zx', 'forward tab stops': 'a\x1b[2Ix',
    'long parameters': '\x1b[00000005;0000000006Hx\x1b[;9Hy\x1b[2;Hz', 'colon colors': '\x1b[38:2::1:2:3mab\x1b[48:5:4mcd\x1b[0m',
    'cleared screen': 'one\r\ntwo\x1b[2J\x1b[Hnew', 'cleared line by line': LINES + '\x1b[H\x1b[Jnew',
    'cleared twice': LINES + '\x1b[2J\x1b[3J\x1b[Hnew', 'cleared inside margins': LINES + '\x1b[3;6r\x1b[2J\x1b[r\x1b[Hnew',
    'cleared other screen': 'main\x1b[?1049h' + LINES + '\x1b[2J\x1b[Hnew',
    'full reset in a full-screen program': 'main\x1b[?1049halt\x1bcX\x1b[?47h\x1b[?47lY',
    'soft reset in a full-screen program': 'main\x1b[?1049halt\x1b[!pX', 'soft reset then leave': 'main\x1b[?1049halt\x1b[!pX\x1b[?1049lY',
    'scrolled away': LINES + '\x1b[12Sx', 'scrolled away in margins': LINES + '\x1b[1;6r\x1b[9S\x1b[rx',
    'erase history': LINES + '\r\n' * 12 + 'z\x1b[3J', 'erase rectangle': LINES + '\x1b[2;2;4;6$z',
    'fill rectangle': LINES + '\x1b[88;2;2;4;6$x', 'copy rectangle': LINES + '\x1b[2;2;4;6;1;6;14;1$v',
    'tab over text': 'abcdefghijkl\r\tX', 'tab then spaces': 'a\t  b\t', 'tab at the edge': 'x\x1b[1;38H\ta\tb',
    'tab in color': '\x1b[44ma\tb\x1b[0m', 'tabs in lines': 'a\tb\r\n\tc\r\n\t\td\r\ne\t\r\nf',
    'repeat a line': '\x1b(0q\x1b[6b\x1b(B', 'repeat across the edge': 'x' * 38 + 'y\x1b[4bz',
    'saved set': '\x1b(0\x1b7\x1b(Bq\x1b8q', 'saved shift': '\x1b)0\x0e\x1b7\x0fq\x1b8q',
    'saved origin': LINES + '\x1b[3;6r\x1b[?6h\x1b7\x1b[?6l\x1b8\x1b[2;2HX\x1b[?6l\x1b[r',
    'saved pending wrap': 'w' * 40 + '\x1b7\x1b[5;5Hx\x1b8Y',
    'saved wrap mode': '\x1b[?7l\x1b7\x1b[?7h\x1b8' + 'w' * 42 + '\x1b[?7h',
    'saved in another screen': '\x1b[3;5H\x1b7\x1b[?47h\x1b[8;8H\x1b7\x1b[?47l\x1b8x',
    **{f'pending wrap and {name}': 'w' * 40 + sequence + 'Y' for name, sequence in (
        ('mode', '\x1b[?25h'), ('color', '\x1b[31m'), ('ANSI mode', '\x1b[4h\x1b[4l'), ('report', '\x1b[5n'),
        ('erased line', '\x1b[K'), ('title', '\x1b]2;a\x07'), ('margins', '\x1b[1;5r'), ('tab', '\t'),
        ('bell', '\x07'), ('shape', '\x1b[2 q'), ('erased screen', '\x1b[J'), ('inserted lines', '\x1b[L'),
        ('line feed', '\n'), ('same column', '\x1b[40G'), ('forward', '\x1b[C'), ('deleted character', '\x1b[P'),
        ('inserted character', '\x1b[@'), ('erased character', '\x1b[X'), ('deleted line', '\x1b[M'),
        ('erased start', '\x1b[1K'), ('erased whole line', '\x1b[2K'), ('erased screen start', '\x1b[1J'),
        ('erased whole screen', '\x1b[2J'), ('back', '\x1b[D'), ('backspace', '\b'), ('scroll', '\x1b[S'),
        ('index', '\x1bD'), ('back tab', '\x1b[Z'), ('column tab', '\x1b[I'), ('row', '\x1b[3d'), ('own tab', '\x1bH'))},
    'nothing saved (soft)': '\x1b[4;4Hab\x1b7\x1b[!p\x1b8c', 'nothing saved': '\x1b[4;4Hab\x1b8c', 'colors stay': '\x1b]4;1;#123456\x07ab', 'left margin': LINES + '\x1b[?69h\x1b[3;8s\x1b[4;5H\x1b[2L\x1b[?69l',
}


def receive(fd, enough, seconds=1.5):
    data, end = b'', time.monotonic() + seconds
    while time.monotonic() < end:
        if select.select([fd], [], [], .05)[0]:
            data += os.read(fd, 4096)
        elif enough(data):
            break
    return data


def probe(folder):
    """Runs in the terminal. Another file tells it that a screen has been copied."""
    fd, folder = 0, Path(folder)
    before = termios.tcgetattr(fd)
    tty.setraw(fd)
    replies = {}
    for name, sequence in REPLIES.items():
        os.write(1, b'\x1b[!p\x1b[r\x1b[m\x1b[H\x1b[2J' + sequence.encode() + b'\x1b[0n\x1b[5n')
        data = receive(fd, lambda data: data.endswith(b'\x1b[0n'))
        replies[name] = data.removesuffix(b'\x1b[0n').decode('latin1')
    (folder / 'replies').write_text(json.dumps(replies))
    for index, (name, sequence) in enumerate(SCREENS.items()):
        data = sequence if isinstance(sequence, bytes) else sequence.encode()
        os.write(1, b'\x1bc' + data + b'\x1b[6n')
        report = receive(fd, lambda data: data.endswith(b'R'))
        (folder / 'part').write_bytes(report)
        (folder / 'part').rename(folder / f'at{index}')
        while not (folder / f'copied{index}').exists():
            time.sleep(.01)
        receive(fd, lambda data: True, .1)
    termios.tcsetattr(fd, termios.TCSANOW, before)


def compare():
    from pair import KRYON, XFCE, Terminal, passed, primary, wait_for, xdo
    results = {}
    for program in (XFCE, KRYON):
        # Kryon Terminal starts with other colors than Xfce.
        with Terminal(program, f'exec python3 {Path(__file__).resolve()} --probe "$HOME"',
                      {'palette': ','.join('#' + color for color in PALETTE.split())}) as window:
            replies = wait_for(lambda: (window.home / 'replies').exists() and
                               (window.home / 'replies').read_text(), bool, 60)
            seen = {name: repr(reply) for name, reply in json.loads(replies).items()}
            for index, name in enumerate(SCREENS):
                report = wait_for(lambda: (window.home / f'at{index}').exists() and
                                  (window.home / f'at{index}').read_bytes(), bool)
                sp.run(['xclip', '-selection', 'primary', '-i'], input=b'old', check=True, timeout=5)
                wait_for(primary, lambda text: text == 'old')
                xdo('key', 'ctrl+shift+a')
                try:
                    text = wait_for(primary, lambda text: text not in ('', 'old'))
                except AssertionError:
                    raise AssertionError(f'{program}: nothing was copied after {name}')
                seen[name] = f'{text.rstrip()!r} {report!r}'
                (window.home / f'copied{index}').touch()
            results[program] = seen
    same, unexpected = 0, []
    for name, expected in results[XFCE].items():
        actual = results[KRYON][name]
        same += actual == expected
        if actual != expected:
            print(f'{name}:\n  Xfce  {expected}\n  Kryon {actual}')
            if name not in KNOWN:
                unexpected.append(name)
    assert not unexpected, unexpected
    passed(f'{same} of {len(results[XFCE])} control sequences give the same reply or screen')


if sys.argv[1:2] == ['--probe']:
    probe(sys.argv[2])
else:
    compare()
