"""Exercise standalone command output and the X11 window class."""
import os
import subprocess as sp
import tempfile

with tempfile.TemporaryDirectory() as home:
    os.environ.update(HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home,
                      ZX_NAMESPACE_ROOT=home, SHELL='/bin/sh')
    terminal = 'build/terminal'
    for short, long, expected in [('-h', '--help', b'--working-directory'),
                                  ('-V', '--version', b'Kryon Terminal')]:
        brief = sp.check_output([terminal, short], timeout=4)
        assert expected in brief and brief == sp.check_output([terminal, long], timeout=4), brief
    ansi = sp.check_output(['xfce4-terminal', '--color-table'], timeout=4)
    table = sp.check_output([terminal, '--color-table'], timeout=4)
    assert table == ansi, (len(table), len(ansi), table[:90], table[-90:])
    print('Matched all', len(table), 'bytes of the Xfce ANSI color table')
    with sp.Popen([terminal, '--class=KryonCheck', '-T', 'Class', '-H', '-x',
                   'printf', '--help']) as app:
        try:
            win = sp.check_output(['timeout', '5', 'xdotool', 'search', '--sync',
                                   '--onlyvisible', '--name', '^Class$'], text=True).split()[0]
            prop = sp.check_output(['xprop', '-id', win, 'WM_CLASS'], text=True)
            assert 'KryonCheck' in prop, prop
            print(prop.strip())
        finally:
            app.terminate()
            app.wait(timeout=3)
