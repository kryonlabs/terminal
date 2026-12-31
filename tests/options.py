"""Exercise standalone command output and the X11 window class."""
import os
import subprocess as sp
import tempfile

with tempfile.TemporaryDirectory() as home:
    os.environ.update(HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home,
                      ZX_NAMESPACE_ROOT=home, SHELL='/bin/sh')
    terminal = 'build/terminal'
    for short, long, expected in [('-h', '--help', b'--working-directory'),
                                  ('-V', '--version', b'Terminal Emulator')]:
        brief = sp.check_output([terminal, short], timeout=4)
        assert expected in brief and brief == sp.check_output([terminal, long], timeout=4), brief
    ansi = sp.check_output(['xfce4-terminal', '--color-table'], timeout=4)
    table = sp.check_output([terminal, '--color-table'], timeout=4)
    assert table == ansi, (len(table), len(ansi), table[:90], table[-90:])
    print('Matched all', len(table), 'bytes of the Xfce ANSI color table')
    for flag in ['-x', '-e', '-T', '--class', '--working-directory', '--font',
                 '--geometry', '--initial-title', '--dynamic-title-mode=bad',
                 '--zoom=8', '--unknown-option']:
        for program in ['xfce4-terminal', terminal]:
            run = sp.run([program, '--disable-server', flag], capture_output=True, timeout=4)
            assert run.returncode == 1 and not run.stdout, (program, flag, run)
            assert flag.split('=')[0].encode() in run.stderr, (program, flag, run.stderr)
    print('Matched Xfce exit status and stderr for missing, invalid and unknown options')
    for args, diagnostic in [(['--color-bg=nocolor'], b'nocolor'),
                             (['--color-text', '#ggg'], b'#ggg'),
                             (['--command='], b'empty'), (['-e', '   '], b'empty')]:
        for program in ['xfce4-terminal', terminal]:
            run = sp.run([program, '--disable-server', *args], capture_output=True, timeout=4)
            assert run.returncode == 1 and not run.stdout and diagnostic in run.stderr, run
    print('Matched Xfce rejection of invalid colors and blank desktop commands')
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
