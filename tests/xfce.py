"""Run via make compare on an isolated X server."""
import os
import subprocess as sp
import tempfile
import time


def titles():
    tree = sp.check_output(['xwininfo', '-root', '-tree'], text=True)
    return [line.split('"')[1] for line in tree.splitlines() if '"' in line]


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
                      SHELL='/bin/sh')
    for program in ['xfce4-terminal', 'build/terminal']:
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
