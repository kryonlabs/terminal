# Xfce Terminal compatibility

The reference is the Linux `xfce4-terminal` 1.1.4 application, the
[1.1.4 option parser](https://github.com/xfce-mirror/xfce4-terminal/blob/xfce4-terminal-1.1.4/terminal/terminal-options.c),
[window actions](https://github.com/xfce-mirror/xfce4-terminal/blob/xfce4-terminal-1.1.4/terminal/terminal-window.c),
[search dialog](https://github.com/xfce-mirror/xfce4-terminal/blob/xfce4-terminal-1.1.4/terminal/terminal-search-dialog.c),
[usage guide](https://docs.xfce.org/apps/xfce4-terminal/usage) and
[preferences](https://docs.xfce.org/apps/xfce4-terminal/preferences).
The Linux comparisons use a private display and real PTYs. What still differs is
listed under [Differences](#differences).

## Direct comparisons

Run `make check all` from `kryon/terminal`, then run the individual Make
targets below. Each GUI check starts a private X server. No desktop session
or personal profile is needed.

| Target | Observations compared between Xfce and Kryon |
| --- | --- |
| `compare` | Joined short options, the `--` delimiter, initial and active tabs, inherited launch directory, shell title updates, `%#`, `%d`, `%D`, `%w`, dynamic title modes, wheel navigation, keyboard tab moves, reopening tabs in place and retaining focus after a background close |
| `check-session-controls` | Quoted command vectors, plus Kryon checks for login shells, foreground jobs, signals, reset, held commands, scrollbar, palette and font metrics |
| `check-keys` | Compare raw PTY bytes for cursor and editing keys, Tab and Shift+Tab, Ctrl+C, Ctrl+D, Alt+B, Ctrl+arrows, F2, F5, F12 and a UTF-8 paste. Repeat in application cursor mode with bracketed paste enabled |
| `check-history` | Select and copy the visible top row after Shift+Home, Shift+Down, Shift+End and typing a character, then check the byte reaching the PTY |
| `check-broadcast` | Compare bytes delivered to two PTYs with bracketed paste enabled, including spaces, repeated sends and a literal key name |
| `check-search` | Copy the selected text after a mixed-case query, Enter, Alt+P and Alt+N. Compare newest, previous and wrapped results in scrollback, including a word spanning two display rows, and check that no search keys reached the PTY |
| `check-selection` | Select styled Unicode text, read PRIMARY, parse the HTML target and its UTF-8 source, and check ordinary Copy separately |
| `check-drop` | Drag multiple local files from GTK to each terminal and compare shell-quoted input, including Unicode, apostrophes and spaces |
| `check-options` | Compare the complete ANSI color table on stdout and verify exit status 1 with the offending option on stderr for 11 invalid invocations. Also compare errors for invalid colors and empty commands |
| `check-close` | Cancel a window manager close, close just the active tab or confirm all tabs in a separate D-Bus session |
| `check-appearance` | Read grid size from `stty`, signed monitor offsets from X11, and icon dimensions and pixels from `_NET_WM_ICON`. Compare actual foreground and background pixels for `red4`, `Light Blue`, `#ABc` and `#ffff00008000` |
| `check-encoding` | For each of the 42 encodings that VTE accepts, show a sample of the set from the child, copy it from the screen, paste it back and read the PTY bytes and the `iutf8` line setting. Paste text with one unsupported character and check that nothing arrives. Run the four sets that VTE lacks on Kryon alone, against `iconv` samples |
| `check-layout` | Read the default 80-column, 24-row PTY grid with the menubar visible |
| `check-dropdown` | Measure the default drop-down on a private 1280×1024 screen. Under a private xfwm4, run `--drop-down` again to hide and show the same window, take the focus away, and add a tab with `--tab --drop-down` while the first shell keeps running |
| `check-move-tabs` | With two windows open under a private xfwm4, run `--tab` and type into the tab that it adds to the window used last |
| `check-shortcuts` | Compare unbound control letters including Ctrl+Shift+Y, Ctrl+I, Ctrl+J, Ctrl+M and Ctrl+Alt+Y in raw mode |
| `check-looks` | Compare pixels for bold and faint text, twelve kinds of lines at three font sizes, box characters in three cell sizes, the cursor, cell spacing, the desktop font, blinking text, all five image styles, the colors of a desktop theme, varied tab backgrounds and a see-through window under a private compositing manager. Also compare the characters of a double-click and lines after a narrower and wider window |
| `check-behavior` | Count the bells of the X server and read the urgency hint. Compare the changing color of a tab with new output, the bar that offers to relaunch a command, menu access keys, F10 with the arrow keys, the size of a new window, the opacity of Find, each zoom step, the focus reports to programs in two tabs, the wheel in history and in full-screen programs of 12 and 31 rows, and the window size that a program asks for. For Kryon, also load a preset and act as a notification area that uses the status icon |
| `check-vt` | Send 179 control sequences to both and compare the replies, the cursor position and the copied screen: colors, modes, reports, editing, rectangles, tabs, margins, saved cursors, resets, wrapping at the right edge and what a cleared screen leaves in the history. Eight known differences are listed in the test |
| `check-manager` | Under a private xfwm4, read `WM_WINDOW_ROLE`, the minimized start, `--display` and fullscreen from `--fullscreen` and F11. For Kryon, also toggle the borders and read `_NET_STARTUP_ID` |
| `check-windows` | Find two distinct window titles from a single `--window` invocation, also using the ZX runner for Kryon |

## Kryon-specific checks

| Target | Evidence |
| --- | --- |
| `check-input` | Read-only input suppression, paste cancellation and confirmation, title shortcut and double-click rename |
| `check-contents` | Save 500 Unicode rows including off-screen history and preserve an existing destination |
| `check-preferences` | Run `--preferences` without a child process, save a title and a switch, read the title on relaunch, edit the live title and preserve unrelated configuration |
| `check-tabs` | Select by menu after reordering, sample custom title color pixels, reopen a closed tab and reset its color |
| `check-mouse` | Check F10 and Escape via PTY size, tab context actions, and the bytes sent by right-click menu, clipboard and primary selection settings |
| `check-restore` | Restore desktop and rooted Taiji tabs from a shared state directory and inspect actual child executables, roots and active tab |
| `check-taiji` | Reject every other `--shell` in options, tabs and windows. Inspect the shell executable, PTYs and environment for both tabs, then open the image through a descriptor, copy a same-line regex match in the Taiji runner and request another window |
| `check-encoding` | Also choose encodings by filter in the dialog, type and paste in each, change the default from Preferences with a tab that has its own choice, reopen that tab and restore the session |
| `check-taiji-windows` | Install Taiji in a temporary home with this build and the SDK's current runner. Under a private xfwm4, detach a tab with an unfinished guest command, finish it in the new window and open a tab in its folder. From the guest prompt, run `terminal --tab`, `--window` and `--drop-down`, and open Explorer in the tab's folder |
| `check-taiji-files` | Sample a guest background image, then try a host path, links and parent folders for images and fonts, a desktop profile naming host files, and other displays |
| `check-taiji-encoding` | In the Taiji runner and guest shell, choose KOI8-R, write and read a file with a Cyrillic name, show a KOI8-R file with `cat`, refuse unsupported text and return to UTF-8 |
| `check-taiji-selection` | Search across the right margin of an 80-column Taiji shell and inspect PRIMARY, HTML, named colors and plain copy through the Taiji runner |
| `check-taiji-hosted` | Repeat the selection checks with the staged Taiji desktop Terminal image |
| `check-taiji-rill` | Start an isolated Rill session and verify wrapped search, PRIMARY and both copy formats in its default Terminal window |

`check-selection` also replaces PRIMARY from an independent X11 client and checks
that ordinary Copy leaves it available for pasting into the PTY.
`check-search` also exercises Kryon’s case and whole-word options, same-row
navigation, disabled wrap and a regular expression after wide Unicode cells.
`check-broadcast` also verifies read-only exclusion. `check-history` checks
Kryon's opt-out for scrolling on keystrokes and queries actual PTY dimensions
before zoom, after zoom and after reset. `check-options` also checks the
X11 class and the short and long forms of version and help. `check-close`
checks the confirmation opt-out. `check-layout` measures a saved 91×28 grid
with tabs along each edge and drags vertical tabs. `check-dropdown` also
checks custom positions and dimensions, reads every step of the sliding window
and the unchanged size of its shell, and tests **Keep Open**, the opacity and
focusing an open drop-down. It also reads the startup notification that the open
window completes. `check-move-tabs` also detaches a tab, drops tabs on the desktop
and on another window, and types into each to prove that the same process answers,
also after the window that started it has closed. `check-shortcuts` remaps New Tab,
checks conflict rejection, restarts Terminal and tests clearing and resetting
the shortcut while observing bytes delivered to the shell. It also rebinds
Help, the File menu and direct tab selection, reorders tabs and verifies that
the original F1 and F10 sequences reach the PTY.

## Windows and moved tabs

Each window is its own process, while all Xfce windows share one. A leading
`--tab` adds its tabs to the window that had the focus last, and `--drop-down`
shows or hides the open drop-down on that display. `--disable-server` opts out of
both. **Detach Tab** and tabs dropped outside the window move the running program
with its screen, history and modes. As in Xfce, the only tab of a window stays
unless it is dropped on another window. A drop-down keeps running while hidden.

The desktop and each Taiji root have separate windows. A program that moved
reports its exit code on Linux 6.15 or later, and 255 on older kernels.

## Runtime and integration boundaries

The app builds a single `terminal.zx`. Ziran's `terminal` package owns
sessions, VT emulation and drawing. `clipboard` provides plain text, HTML, the X11 primary selection and file drops,
`namespace` writes exported files, `desktop` launches additional windows and
opens paths, and `process` supplies arguments and the environment. The UI
uses `mui`, `ui` and `text`. See the [build instructions](../README.md) for
host dependencies and the desktop namespace root.

Taiji's `desktop/terminal.tsx` imports the shared `kryon/terminal/terminal`
view directly. The wrapper passed `ziran check` with the Taiji desktop
lockfile. Taiji supplies its own `SHELL`, `TAIJI_ROOT`, `TAIJI_DIRECTORY`,
`ZX_NAMESPACE_ROOT` and `ZX_NAMESPACE_HOME`. The launcher needs its own
`/bin/terminal.zx` in that root. The descriptor check uses the newly built
image for the first window. The second window uses the existing Taiji
launcher and root. This check does not update that image.

The Taiji coordinator reported that [tests/session at 941c93d](https://git.waozi.xyz/taijios/taiji/commit/941c93d)
passed in an isolated installed Rill session. F4 in Explorer opened Terminal in
the selected guest folder. Ctrl+Shift+T created a second tab. Ctrl+Page Up
returned to the first tab with its unfinished command intact, and Ctrl+Page
Down returned to the second tab. Ctrl+Shift+N opened a new focused Terminal
window. Commands in both tabs and the new window wrote their expected files
in the selected guest folder.

The Taiji shell reports folder changes on its own `TAIJI_DIRECTORY_FD`
socket. The title, new tabs, new windows and reopened tabs use this guest
path. `onGuestTabsChanged` publishes the ordered folders and zero-based
active index to the host. `restoreGuestTabs` accepts that state before the
first frame. A hosted window with a listener leaves persistence to Taiji.

The isolated installed Rill `tests/restore` check verified that a new tab
inherited the selected guest folder. After logging back in, each restored
Terminal tab wrote its proof file in its own folder. `check-restore` also
verified separate `/bin` and `/usr` tabs alongside a desktop session.

## Character encodings

**Terminal → Set Encoding…** lists the encodings of Xfce's menu by language, and
**Default character encoding** in Preferences covers every tab without its own
choice. The converters are portable C99 in Ziran's `text` package, so both hosts
use the same tables. Two entries of Xfce's menu are absent: VTE rejects
ISO-2022-JP and ISO-2022-KR. Kryon also reads ISO-8859-16, ISO-IR-111, TCVN and
ARMSCII-8, which Xfce lists but VTE cannot convert on the reference system.

As in VTE, text with an unsupported character is not sent at all. Kryon says so
in a notice. Mouse reports and control replies are never converted.

Taiji's shell learns the choice over `TAIJI_DIRECTORY_FD` and converts its own
text, so guest files, folder names and arguments stay UTF-8. Bytes printed by
guest C programs, and files that are not UTF-8, reach Terminal unchanged.

## Dependencies

The app and Taiji share the SDK source revisions for Terminal, clipboard,
color and Material controls. Rebuild the Linux X11 view and clipboard providers
when updating the runner. The process source pin includes the Linux provider
headers. These source pins do not require package publication.

Desktop invocations reject blank commands. The Taiji launcher uses the explicit
`--command=` form with `TAIJI_ROOT` set to clear the configured startup command.
Find operates on logical lines, with a limit of 1,048,576 UTF-16 units per line.

## Differences

| Area | Kryon Terminal |
| --- | --- |
| Colors | Has a brighter default palette. **Load a color preset** has the schemes of Xfce |
| Background image | Fills the window by default, where Xfce tiles. Both offer the same five styles |
| Bold text | Also brightens the first eight colors when a program picks them with `38;5` |
| Rewrap off | Cuts lines for good in a narrower window. Xfce brings them back when it widens |
| Curly underline | Stays inside its row, one pixel higher. An underline color has 3 bits per channel |
| Reports | Names itself libvterm with its own version, so programs do not take it for VTE |
| Modes | Also supports line feed mode 20, reverse wrapping and the mouse reports of rxvt. Reports a blinking cursor in mode 12. Neither changes to 132 columns or defers drawing, but the replies about modes 3 and 2026 differ |
| Copied tabs | A program that jumps over several tab stops at once leaves one tab for each |
| Encodings | Reads four more sets and refuses to send part of a text, see above |
| Status icon | Uses the StatusNotifier protocol. A panel that only shows legacy icons has none |
| Relaunch bar | Is also in the **Terminal** menu, because Tab reaches the program instead of the bar |
