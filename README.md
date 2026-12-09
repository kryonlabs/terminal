# Kryon Terminal

Kryon Terminal is a Ziran desktop app. Each tab runs a shell or command in
its own pseudoterminal. The app owns the window, tabs, menus and profile
editor. Ziran's `terminal` module handles PTY I/O, VT emulation, the screen
grid, scrollback, selection and rendering.

## Build and run

The Linux native build needs libvterm 0.3.3 or newer, PangoCairo and Fontconfig
with their development headers and `pkg-config` metadata. Set `BUILD_DIR`
to select another build directory.

During the initial package publication, run these commands in
`apps/kryon/terminal` to build against the pinned Terminal and Clipboard
sources in the parent checkout.

```sh
../../../ziran link ziran/terminal ../../../modules/terminal
../../../ziran link ziran/clipboard ../../../modules/clipboard
```

The development lock contains a local Terminal entry. Once the app lock pins
both published packages, restore them with `../../../ziran install`.
Then build from the Ziran root with `make -C apps/kryon/terminal`.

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

Drag a tab to reorder it. Right-click copies and clears the current selection.
Shift+right-click opens the terminal context menu with a selection active.

The Linux port still needs the legacy window placement and decoration options,
background images and opacity, automatic pointer hiding, ambiguous-width
characters, unlimited scrollback, saved session metadata, and terminal hyperlinks.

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
