"""Offer real Xdnd URI lists from a GTK drag source on the private test display."""
import os
from pathlib import Path
import subprocess as sp
import tempfile
import time

import gi
gi.require_version('Gtk', '3.0')
gi.require_version('Gdk', '3.0')
from gi.repository import Gdk, Gtk


def pump(seconds):
    stop = time.monotonic() + seconds
    while time.monotonic() < stop:
        while Gtk.events_pending():
            Gtk.main_iteration()
        time.sleep(.01)


def drag():
    for args in [('mousemove', '1090', '150'), ('mousedown', '1'),
                 ('mousemove', '1050', '150'), ('mousemove', '700', '160'),
                 ('mousemove', '300', '180'), ('mouseup', '1')]:
        sp.check_call(['xdotool', *args])
        pump(.15)
    pump(.35)


def run(program, root):
    out = root / 'record'
    env = dict(os.environ, HOME=str(root), XDG_CONFIG_HOME=str(root),
               XDG_STATE_HOME=str(root), ZX_NAMESPACE_ROOT='/', SHELL='/bin/sh')
    with sp.Popen([program, '--disable-server', '-T', 'Drop', '--working-directory',
                   str(root), '-x', 'sh', '-c', 'stty raw -echo && cat >record'], env=env) as app:
        try:
            win = sp.check_output(['timeout', '5', 'xdotool', 'search', '--sync',
                                   '--onlyvisible', '--name', '^Drop$'], text=True).split()[0]
            sp.check_call(['xdotool', 'windowfocus', '--sync', win])
            pump(.4)
            drag()
            expected = ''.join("'" + str(path).replace("'", "'\\''") + "' " for path in paths)
            actual = out.read_bytes()
            assert actual == expected.encode(), (program, actual, expected)
            print(program, 'Dropped two quoted paths with trailing space', flush=True)
            if program == 'build/terminal':
                sp.check_call(['xdotool', 'windowfocus', '--sync', win, 'key', 'alt+t', 'Return'])
                pump(.3)
                drag()
                assert out.read_bytes() == actual, 'Input leaked to read-only tab'
        finally:
            app.terminate()
            app.wait(timeout=3)


with tempfile.TemporaryDirectory() as home:
    root = Path(home)
    paths = [root / 'a b', root / "café's $file"]
    for path in paths:
        path.touch()
    source = Gtk.Window(title='Drag source')
    source.move(1020, 100)
    source.set_default_size(150, 100)
    source.drag_source_set(Gdk.ModifierType.BUTTON1_MASK,
                           [Gtk.TargetEntry.new('text/uri-list', 0, 0)], Gdk.DragAction.COPY)
    source.connect('drag-data-get', lambda widget, context, data, info, timestamp:
                   data.set_uris([path.as_uri() for path in paths]))
    source.show_all()
    pump(.2)
    run('xfce4-terminal', root)
    run('build/terminal', root)
    source.destroy()
