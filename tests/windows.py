import os
import signal
import subprocess as sp
import tempfile
import time

with tempfile.TemporaryDirectory() as home:
    os.environ.update(XDG_CONFIG_HOME=home, XDG_STATE_HOME=home,
                      ZX_NAMESPACE_ROOT='/', SHELL='/bin/sh')
    for command in [['xfce4-terminal', '--disable-server'], ['build/terminal'],
                    ['../../ziran/ziran/ziran', 'run', 'build/terminal.zx', '--']]:
        with sp.Popen([*command, '-T', 'One', '--window', '-T', 'Two'],
                      start_new_session=True) as app:
            try:
                for i in range(1200):
                    tree = sp.check_output(['xwininfo', '-root', '-tree'], text=True)
                    if app.poll() is not None:
                        raise AssertionError((command, app.returncode))
                    if i > 40 and command[0] == "build/terminal" and "Two" not in tree:
                        raise AssertionError(tree[:500])
                    if '"One"' in tree and '"Two"' in tree:
                        print(command, 'Two separate windows', flush=True)
                        break
                    time.sleep(.1)
                else:
                    raise AssertionError((command, tree[:600]))
            finally:
                if app.poll() is None:
                    os.killpg(app.pid, signal.SIGTERM)
                app.wait(timeout=4)
