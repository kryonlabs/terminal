"""Run via make compare on an isolated X server."""
import os
import subprocess as sp
import tempfile
import time


def titles():
    tree = sp.check_output(['xwininfo', '-root', '-tree'], text=True)
    return [line.split('"')[1] for line in tree.splitlines() if '"' in line]


def check_keys(program, win, steps):
    for key, expected in steps:
        sp.check_call(['xdotool', 'key', '--delay', '35', key])
        time.sleep(.25)
        actual = sp.check_output(['xdotool', 'getwindowname', win], text=True).strip()
        print(program, key, actual, flush=True)
        assert actual == expected, (program, key, actual, expected)


def check(program, expected, args):
    with sp.Popen([program, '--disable-server', *args]) as child:
        try:
            deadline = time.monotonic() + 5
            while expected not in titles():
                if child.poll() is not None or time.monotonic() > deadline:
                    raise AssertionError((program, args, expected, titles()))
                time.sleep(.05)
            print(program, expected, flush=True)
        finally:
            child.terminate()
            child.wait(timeout=3)


with tempfile.TemporaryDirectory() as home:
    os.environ.update(HOME=home, XDG_CONFIG_HOME=home, XDG_STATE_HOME=home,
                      ZX_NAMESPACE_ROOT=home, SHELL='/bin/sh')
    for program in ['xfce4-terminal', 'build/terminal']:
        check(program, f'1 {os.path.basename(home)} {home} Untitled %z %',
              ['--working-directory', home, '-T', '%# %d %D %w %z %'])
        check(program, '2 child', ['--tab', '-T', '%# %w', '-x', 'sh', '-c',
                                  'printf "\\033]0;child\\007"; sleep 10'])
        check(program, '1-' + os.path.basename(home) + ' - hello',
              ['--working-directory', home, '--initial-title', '%#-%d',
               '--dynamic-title-mode', 'after', '-x', 'sh', '-c',
               'printf "\\033]0;hello\\007"; sleep 10'])
        check(program, 'Joined', ['-HTJoined', '-etrue'])
        check(program, 'Delimited', ['-TDelimited', '--', '--title', 'Ignored'])
        check(program, 'Base - Child', ['--initial-title=Base', '--dynamic-title-mode=AFTER',
                                        '-Hx', 'printf', '\\033]0;Child\\007'])
        first = ['-T', 'First', '-H', '-e', 'true']
        second = ['--tab', '-T', 'Second', '-H', '-e', 'true']
        check(program, 'Second', first + second)
        check(program, 'First', first + ['--active-tab'] + second)
        for mode, expected in [('before', 'Child - Base'), ('after', 'Base - Child'),
                               ('replace', 'Child')]:
            check(program, expected, ['--initial-title', 'Base', '--dynamic-title-mode',
                                      mode, '-H', '-x', 'printf', '\033]0;Child\007'])
        check(program, 'Terminal - ' + home, ['--default-working-directory', home, '--tab', '-H',
                              '-x', 'sh', '-c', 'printf "\\033]0;%s\\007" "$PWD"'])

    for program in ['xfce4-terminal', 'build/terminal']:
        with sp.Popen([program, '--disable-server', '-T', 'Alpha', '--tab', '-T', 'Beta',
                       '--tab', '-T', 'Gamma']) as child:
            try:
                win = sp.check_output(['timeout', '5', 'xdotool', 'search', '--sync',
                                       '--onlyvisible', '--name', '^Gamma$'], text=True).split()[0]
                sp.check_call(['xdotool', 'windowfocus', '--sync', win])
                for button, expected in [('4', 'Beta'), ('5', 'Gamma'), ('5', 'Gamma')]:
                    sp.check_call(['xdotool', 'mousemove', '--window', win, '25', '43',
                                   'click', button])
                    time.sleep(.2)
                    actual = sp.check_output(['xdotool', 'getwindowname', win], text=True).strip()
                    assert actual == expected, (program, button, actual, expected)
                check_keys(program, win, [
                    ('ctrl+shift+Page_Up', 'Gamma'), ('alt+3', 'Beta'),
                    ('ctrl+Page_Up', 'Gamma'), ('ctrl+shift+w', 'Beta'),
                    ('ctrl+shift+d', 'Gamma'), ('alt+3', 'Beta'), ('alt+2', 'Gamma')])
                # Close Alpha in the background. Check it really disappeared,
                # then verify undo restores its position without taking focus.
                sp.check_call(['xdotool', 'mousemove', '--window', win, '25', '43',
                               'click', '2'])
                time.sleep(.25)
                check_keys(program, win, [
                    ('alt+1', 'Gamma'), ('ctrl+shift+d', 'Gamma'),
                    ('alt+1', 'Alpha'), ('alt+2', 'Gamma'), ('alt+3', 'Beta')])
            finally:
                child.terminate()
                child.wait(timeout=3)
