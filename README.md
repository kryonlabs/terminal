# Kryon Terminal

Kryon Terminal is a Ziran desktop app. Each tab runs a shell or command in
its own pseudoterminal. The app owns the window, tabs, menus and profile
editor. Ziran's `terminal` module runs VT emulation, the screen grid, history,
selection, search and input policy in portable C99/ZX. The typed `TerminalView`
displays changed rows through the host drawing provider. Linux supplies PTY I/O,
font metrics and rasterization. System appearance styles the controls separately
from the user's terminal colors.

## Build and run

The Linux native build needs GTK3/GIO, PangoCairo, Fontconfig and GdkPixbuf with their development
headers and `pkg-config` metadata. The pinned libvterm parser compiles into the
portable image. Set `BUILD_DIR` to select another build directory.

The lockfile pins the complete dependency graph to source revisions in the
sibling Ziran checkout, including the same Terminal, clipboard and color
modules as the Taiji desktop.

From `kryon/terminal`, restore the dependencies, check the app and build it.

```sh
../../ziran/ziran/ziran install
make check all
export ZX_NAMESPACE_ROOT=/
build/terminal
build/terminal --working-directory /tmp --tab -T Monitor -e htop
```

To build just the portable image, run `make zx`. Launch it
with `../../ziran/ziran/ziran run build/terminal.zx` from this app directory so the
locked host providers are restored. The same ZX format supports the browser,
where local sessions remain unavailable until a PTY and drawing provider is
supplied. The app displays that capability reason and disables session actions.
The display-free `terminal/engine` entry supports replay on either runner.

To use the same image in a browser, build the web runner from the Ziran
root with the image as its provider profile. This selects the bindings
from the app's locked packages.

```sh
make runner-web RUNNER_PROFILE=../../kryon/terminal/build/terminal.zx
```

Serve the runner files under `build/` and the unchanged `terminal.zx` at the
same HTTP path. Open `zx-runner.html?image=terminal.zx` there.

Terminal reads and writes `$XDG_CONFIG_HOME/terminal/config`, or
`~/.config/terminal/config`. Open **Edit → Preferences** or start
`terminal --preferences` to edit the profile without opening a shell.
Filter by name and press Enter to edit the first match or toggle a switch.
Escape returns to the list. New windows use the saved menubar, toolbar and
border settings unless overridden on the command line.

The Terminal menu also edits the shell, starting
folder, startup command, scrollback limit, font, colors, cursor style,
key bindings and tab behavior. Saved profile changes apply to future tabs.
Font, color, scrollback and cursor changes also apply to open tabs.
Use Unlimited scrollback to retain the full history of a running tab.
Choose a left, right or hidden scrollbar and set an ANSI palette of 16 colors,
or pick a palette with its text colors from **Load a color preset**. Bold text
and the text under the cursor can have colors of their own.
Turn on **Use the desktop theme's text and background colors** to follow the
desktop, or **Vary the background color of each tab** to tell tabs apart.
**Character width** and **Line height** space the cells of the font.
You can also enable a login shell, an audible or visual bell, a request for
attention on a bell and scrolling on output. A tab with new output changes to the
**Tab activity color** for the seconds set in **Tab activity time**, and keeps a
weaker shade until you open it. Set the time to 0 to turn this off.
Disable Scroll on keystroke to keep your place in history while typing.
Set a background image by its local path, choose to tile, center, scale, stretch or
fill it, and set the background opacity from 0 to 100 percent. Without an image, a
compositing window manager shows the desktop through the background. These settings
update open tabs.
When a command ends in a held tab, a bar offers to run it again. Turn off **Offer
to relaunch a finished command** to hide it.
Set Ambiguous character width to `narrow` or `wide`, or pass
`--ambiguous-width narrow` or `--ambiguous-width wide` when starting Terminal.

Terminal starts in your home folder by default. Set **Working directory** to
choose a different starting folder. New tabs inherit the current folder.
Turn on **Open new tabs next to current tab** to insert them beside the
active tab.
Opening a directory from Explorer or with `--working-directory` always uses
the requested folder and leaves saved tabs alone.

Enable **Restore previous tabs on startup** in the Terminal menu or use
`--restore-session` to resume a saved session. With restoration enabled,
Ctrl+Shift+Q saves the tabs and their working directories in
`$XDG_STATE_HOME/terminal/session` or `~/.local/state/terminal/session`.
Closing the last restored tab individually clears that session. Desktop
sessions and each Taiji root keep separate tab lists and active selections.
Restored Taiji tabs keep their own live guest folders and take the shell from the current
launcher. They ignore saved desktop commands and host working directories.

With several tabs open, **Close Window** and Ctrl+Shift+Q ask before closing.
Escape cancels, Alt+A closes only the active tab, and Alt+W or Ctrl+Enter
closes the entire window. Turn off **Confirm closing multiple tabs** in
Preferences to skip the prompt. **Confirm closing a running job** protects individual
tabs with an active foreground job. An idle shell closes immediately.
Use **Terminal → Send Signal** to signal the foreground process group.
**Reset** restores terminal modes and **Reset and Clear** also clears the
screen and scrollback. Both keep the process running.

Use **Terminal → Set Encoding…** when a program or remote host does not use
UTF-8. Type part of a language or name to filter the 46 encodings. The choice
applies to that tab, and returns when the tab is reopened or restored. Set
**Default character encoding** in Preferences for all other tabs. It starts with
the encoding of your locale. Text with a character that the encoding lacks is
not sent, and a notice says so.

Drop local files into the terminal pane to insert shell-quoted paths, each
followed by a space. Drops respect the current namespace and read-only mode.
Drag the scrollbar to browse history. Hold Shift while dragging to select
text in applications such as Vim that handle mouse events themselves.
Set **Tab position** to `top`, `bottom`, `left` or `right` in Preferences.
Choose **Slim tabs** for less padding. Drag a tab along the strip to reorder it. Drop it on another Terminal window
to move it there, or outside to give it a window of its own. **File → Detach Tab**
does the same. The program keeps running with its screen and history.
Right-click a tab to rename, move or close it.
In the pane, right-click opens a menu. Set **Right-click action** to
`clipboard` or `selection` to paste, or `copy` to copy and clear a selection.
Shift+right-click opens the context menu regardless of that setting.
Selecting text publishes it to the X11 primary selection. Middle-click or
choose **Paste Primary Selection** to insert the text selected in another
window. **Copy** updates the clipboard independently. **Copy as HTML** in
Edit or the context menu preserves colors and emphasis. Pasting into a text
editor inserts the HTML source. You can assign a shortcut in Preferences.
Ctrl-click or Alt-click opens an OSC 8 link, printed HTTP URL or email
address. Enable **Open links with middle click** to use the middle button
instead. Use the context menu on a link to open it or copy its address.

`terminal --tab` adds a tab to the window that had the focus last.

`--drop-down` opens an undecorated window centered along the top of the
active monitor at 80 percent of its width and 50 percent of its height.
Run it again to hide or show that window, for example from a desktop shortcut.
It also hides when it loses the focus, unless **Keep Open** beside the tabs is
on. Its programs keep running.
Preferences controls both dimensions, horizontal and vertical placement,
borders, tab visibility, opacity, focus behavior, the time of a sliding
animation, a status icon in the notification area and whether the window stays
above others. Click the icon to show or hide the window. Position
percentages measure the free space left after sizing the window. `--maximize`, `--fullscreen`,
`--minimize` and `--hide-borders` set the initial window state. **View → Toggle
Fullscreen** and **Toggle Window Borders** change it later. With Auto-hide mouse enabled in
the Terminal menu, typing in the terminal hides the pointer until it moves or a
button is pressed. Closing the window saves the session as Ctrl+Shift+Q does
and stops every tab's shell before Terminal exits.

Press F1 or use **Help → Contents** to open local instructions. Choose
**Keyboard Shortcuts** there, or search for `Shortcut for` in **Edit → Preferences**.
Press the new key combination and Enter. Backspace clears the assignment
and Delete restores its default. A shortcut already in use must be cleared
before assigning it to another action. The menus show the current bindings.
The help, File menu, direct tab and history shortcuts can also be reassigned.
Hold Alt to see the access key of each menu, such as Alt+F for File. The letters
underlined in an open menu choose its commands. A shortcut with the same keys goes first.
**Disable menu access keys** sends them to the shell instead. The table shows the defaults.

| Shortcut | Action |
| --- | --- |
| Ctrl+Shift+T / Ctrl+Shift+W | Open or close a tab |
| Ctrl+Shift+N / Ctrl+Shift+D | Open a window or undo closing a tab |
| Ctrl+Shift+S | Set the tab title, or clear it to resume automatic titles |
| Ctrl+Shift+Page Up / Page Down | Move the active tab left or right |
| Shift+Up / Shift+Down | Scroll one line |
| Shift+Home / Shift+End | Go to the beginning or end of history |
| Wheel over tabs | Switch tabs without wrapping |
| Ctrl+Shift+M / F10 | Toggle the menubar or go to it. Then use the arrow keys and Enter |
| Ctrl+Tab / Ctrl+Shift+Tab | Next or previous tab |
| Ctrl+Page Up / Ctrl+Page Down | Previous or next tab |
| Alt+1 through Alt+9 | Switch directly to a tab |
| Ctrl+Shift+C / Ctrl+Insert | Copy selection |
| Ctrl+Shift+V / Shift+Insert | Paste system clipboard |
| Middle click in pane | Paste the latest text selected in this Terminal window |
| Ctrl+Shift+F / G / B | Find, find next or find previous |
| Shift+Page Up / Shift+Page Down | Scroll one page |
| Ctrl++ / Ctrl+- / Ctrl+0 | Zoom in, out or reset |
| Ctrl+Shift+wheel | Zoom in or out |
| F11 | Toggle fullscreen |

In **Find**, enter text and press Enter to select the newest match. Enter or
Alt+P moves to the previous match, including matches on the same line. Alt+N
moves forward. Toggle **Match case** (Alt+C), **Whole words** (Alt+W),
**Regular expression** (Alt+R) or **Wrap around** (Alt+A). By default, Find
ignores case and wraps through scrollback. Text and regular expressions can
span soft wraps. A hard line break ends the match. Escape leaves the match
selected for copying.

## Launching windows and tabs

`--help`, `--version` and `--color-table` print to standard output and exit.
Unknown options, missing arguments, invalid title modes and out-of-range zoom
levels report an error on standard error and exit with status 1. Short options
can be joined, as in `-HTBuild -x make`. A standalone `--` stops option parsing.
`-x` takes the remaining words as the command and its arguments. `-e` parses a
single command string with quoting. Neither expands variables or runs shell
redirections. Pass a shell explicitly when needed. Use **Relaunch Command**
to run a finished `--hold` command again in the same tab.
Use `--class NAME` and `--role NAME` to set the X11 window class and role.
`--display NAME` opens a window on another X11 display and `--default-display`
does so for every window without its own. `--startup-id ID` completes a startup
notification, which otherwise comes from `DESKTOP_STARTUP_ID`. `-I` or `--icon` accepts a
system icon name or an absolute image path within the current namespace.
**Default window size** sets the starting grid in columns and rows. It starts
at `80x24`. An explicit `--geometry 80x24+37+53` requests 80 columns and 24 rows at the given offset.
Negative offsets measure from the right and bottom of the monitor. Terminal
measures the configured font and accounts for the scrollbar before opening the grid.

Use `--window` between windows and `--tab` between tabs. Terminal selects the
last tab unless you mark a tab with `--active-tab`. `--default-working-directory`
sets the default for subsequent tabs. `--working-directory` overrides one tab.
`--initial-title` follows `--dynamic-title-mode` (`before`, `after`, `replace`,
`none`). `-T` fixes a title. Per tab, `--color-text` and `--color-bg` accept CSS and X11
names such as `red4` or `"Light Blue"` and RGB hex values with one to four
digits per channel, such as `#abc` or `#aabbcc`. `--font 'Monospace 12'` and `--zoom` from -7 to 7 apply to the window.

The Tabs menu lists open tabs in their current order. Double-click a tab to
edit its title. Use **Terminal → Set Title Color** to assign a `#RRGGBB`
color or clear it to return to the theme. Undo Close Tab restores the color.
`-T`, **Set Title**, **Initial title** and
`--initial-title` expand `%d` to the current folder name, `%D` to its full path,
`%w` to the title supplied by the shell, and `%#` to the session number.
Taiji uses the virtual directory from `TAIJI_DIRECTORY`. With `TAIJI_ROOT` set,
every tab runs the guest shell in `SHELL`, and `--shell` accepts no other path.
`--display` must name the current display. A background image or font file is read
from the guest root, without links or parent folders. The guest keeps its own
choice of both, because the shared desktop profile names host files.

Undo Close Tab restores the tab's position and opens a fresh shell in its
previous folder without replaying commands. Reopening a background tab keeps
the current tab selected. Read-only mode blocks keyboard, paste and mouse input to the shell
while allowing selection and scrolling. Ctrl+Enter confirms a multiline paste.
Escape cancels it. The View menu toggles the toolbar independently of tabs. The toolbar can
open tabs and windows, copy and paste, search text, switch tabs and open
Preferences or Help.

## Local integration checks

The [Xfce compatibility report](docs/xfce.md) lists the reference behaviors,
Taiji launch requirements and remaining gaps. Run the checks in sequence
from `kryon/terminal`.

```sh
make check all
make compare check-input check-keys check-broadcast check-history check-options \
  check-preferences check-close check-tabs check-appearance check-dropdown \
  check-mouse check-shortcuts check-layout check-session-controls check-search check-selection check-drop \
  check-contents check-windows check-taiji check-restore check-taiji-selection check-taiji-hosted \
  check-taiji-rill check-encoding check-taiji-encoding
```

These checks use private Xvfb displays, Python 3, Xauth, xwininfo, xprop, xdotool,
xclip, dbus-run-session, Python Xlib and GTK3 bindings and the installed xfce4-terminal. The Taiji check requires the sibling
Taiji build and its root. The tests inspect the shell and environment of both
PTYs. `check-taiji-selection` opens the local image through Taiji’s runner.
`check-taiji-hosted` requires a current staged `root/bin/terminal.zx` and
exercises the desktop wrapper with the same guest shell. Neither check
replaces an installed image. `check-taiji-rill` starts an isolated Rill session
from a temporary installation and opens Edit with a click because Rill reserves
Alt+E for Explorer.

The Linux namespace provider requires an explicit `ZX_NAMESPACE_ROOT` at
launch. Use `/` in a full desktop session for the Ziran desktop action provider
and separate windows. Taiji keeps its restricted root.
Ctrl+Shift+N there uses the `terminal` launcher on Taiji's PATH and the virtual
folder supplied by `TAIJI_DIRECTORY`. This also works when the runner receives
the image through `/proc/self/fd/N`. The launcher must be installed alongside
the Taiji host and `/bin/terminal.zx` must be present in the selected root.

**Terminal → Save Contents** saves the active screen and retained scrollback
as UTF-8. Enter a new absolute path within `ZX_NAMESPACE_ROOT`. Existing files
are preserved. Saving clears the current selection and leaves the clipboard
alone. In an alternate screen application, only that screen is exported.

**Edit → Copy Input to All Tabs** sends one line of text to all running,
writable tabs in the window. Enter sends the text without a trailing newline.
The entry stays open for further sends. Escape returns to the active tab.
