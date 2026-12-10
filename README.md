# Kryon Terminal

Kryon Terminal is a Ziran desktop app. Each tab runs a shell or command in
its own pseudoterminal. The app owns the window, tabs, menus and profile
editor. Ziran's `terminal` module handles PTY I/O, VT emulation, the screen
grid, scrollback, selection and rendering.

## Build and run

The Linux native build needs PangoCairo, Fontconfig and GdkPixbuf with their development
headers and `pkg-config` metadata. The Terminal module builds its pinned VT
parser. Set `BUILD_DIR` to select another build directory.

Restore the locked packages from the app directory, then build from the
Ziran root.

```sh
(cd apps/kryon/terminal && ../../../ziran install)
make -C apps/kryon/terminal
```

```sh
make -C apps/kryon/terminal check
apps/kryon/terminal/build/terminal
apps/kryon/terminal/build/terminal --working-directory /tmp --tab -T Monitor -e htop
```

Terminal reads and writes `$XDG_CONFIG_HOME/terminal/config`, or
`~/.config/terminal/config`. The Terminal menu edits the shell, starting
folder, startup command, scrollback limit, font, colors, cursor style,
key bindings and tab behavior. Saved profile changes apply to future tabs.
Font, color, scrollback and cursor changes also apply to open tabs.
Use Unlimited scrollback to retain the full history of a running tab.
Set a background image by its local path and set the background opacity from
0 to 100 percent. Both settings update open tabs.
Set Ambiguous character width to `narrow` or `wide`, or pass
`--ambiguous-width narrow` or `--ambiguous-width wide` when starting Terminal.

Ctrl+Shift+Q saves the open tabs and their working directories. An ordinary
launch restores them from `$XDG_STATE_HOME/terminal/session`, or
`~/.local/state/terminal/session`.

Drag a tab to reorder it. Right-click copies and clears the current selection.
Shift+right-click opens the terminal context menu with a selection active.
Ctrl-click or Alt-click opens an OSC 8 link, printed HTTP URL or email
address. Right-click a link to open it or copy its address.

`--drop-down` opens an undecorated window above other windows, without the
menubar or tab bar, across the top of the active monitor at 45 percent of its
height, from 280 to 720 pixels. `--maximize`, `--fullscreen` and
`--hide-borders` set the initial window state. With Auto-hide mouse enabled in
the Terminal menu, typing in the terminal hides the pointer until it moves or a
button is pressed. Closing the window saves the session as Ctrl+Shift+Q does
and stops every tab's shell before Terminal exits.

| Shortcut | Action |
| --- | --- |
| Ctrl+Shift+T / Ctrl+Shift+W | Open or close a tab |
| Ctrl+Tab / Ctrl+Shift+Tab | Next or previous tab |
| Ctrl+Page Up / Ctrl+Page Down | Previous or next tab |
| Alt+1 through Alt+8 | Switch directly to a tab |
| Ctrl+Shift+C / Ctrl+Insert | Copy selection |
| Ctrl+Shift+V / Shift+Insert | Paste system clipboard |
| Middle click in pane | Paste Terminal's primary selection or system clipboard |
| Ctrl+Shift+F / G / B | Find, find next or find previous |
| Shift+Page Up / Shift+Page Down | Scroll one page |
| Ctrl++ / Ctrl+- / Ctrl+0 | Zoom in, out or reset |
