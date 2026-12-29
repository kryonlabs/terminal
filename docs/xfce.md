# Xfce Terminal compatibility

The reference is the Linux `xfce4-terminal` 1.1.4 application, the
[1.1.4 option parser](https://github.com/xfce-mirror/xfce4-terminal/blob/xfce4-terminal-1.1.4/terminal/terminal-options.c),
[window actions](https://github.com/xfce-mirror/xfce4-terminal/blob/xfce4-terminal-1.1.4/terminal/terminal-window.c),
[search dialog](https://github.com/xfce-mirror/xfce4-terminal/blob/xfce4-terminal-1.1.4/terminal/terminal-search-dialog.c),
[usage guide](https://docs.xfce.org/apps/xfce4-terminal/usage) and
[preferences](https://docs.xfce.org/apps/xfce4-terminal/preferences).
On Linux the build at `f4e47da` passed all 20 checks below across focused
runs, including 13 comparisons with Xfce and seven Kryon integration checks.
The tests use the current Ziran checkout with local module links. The tested
terminal module revision is `29aa5f1655202cba32314db6aea7e76a3f13704f`.
Full parity remains open.

## Direct comparisons

Run `make check all` from `kryon/terminal`, then run the individual Make
targets below. Each GUI check starts a private X server. No desktop session
or personal profile is needed.

| Target | Observations compared between Xfce and Kryon |
| --- | --- |
| `compare` | Joined short options, the `--` delimiter, initial and active tabs, inherited launch directory, shell title updates, `%#`, `%d`, `%D`, `%w`, dynamic title modes, wheel navigation, keyboard tab moves, reopening tabs in place and retaining focus after a background close |
| `check-keys` | Compare raw PTY bytes for cursor and editing keys, Tab and Shift+Tab, Ctrl+C, Ctrl+D, Alt+B, Ctrl+arrows, F2, F5, F12 and a UTF-8 paste. Repeat in application cursor mode with bracketed paste enabled |
| `check-history` | Select and copy the visible top row after Shift+Home, Shift+Down, Shift+End and typing a character, then check the byte reaching the PTY |
| `check-broadcast` | Compare bytes delivered to two PTYs with bracketed paste enabled, including spaces, repeated sends and a literal key name |
| `check-search` | Copy the selected text after a mixed-case query, Enter, Alt+P and Alt+N. Compare newest, previous and wrapped results in scrollback and check that no search keys reached the PTY |
| `check-drop` | Drag multiple local files from GTK to each terminal and compare shell-quoted input, including Unicode, apostrophes and spaces |
| `check-options` | Compare the complete ANSI color table on stdout and verify exit status 1 with the offending option on stderr for 11 invalid invocations |
| `check-close` | Cancel a window manager close, close just the active tab or confirm all tabs in a separate D-Bus session |
| `check-appearance` | Read grid size from `stty`, signed monitor offsets from X11, and icon dimensions and pixels from `_NET_WM_ICON` |
| `check-layout` | Read the default 80-column, 24-row PTY grid with the menubar visible |
| `check-dropdown` | Measure the default drop-down on a private 1280×1024 screen |
| `check-shortcuts` | Compare unbound control letters including Ctrl+Shift+Y, Ctrl+I, Ctrl+J, Ctrl+M and Ctrl+Alt+Y in raw mode |
| `check-windows` | Find two distinct window titles from a single `--window` invocation, also using the ZX runner for Kryon |

## Kryon-specific checks

| Target | Evidence |
| --- | --- |
| `check-input` | Read-only input suppression, paste cancellation and confirmation, title shortcut and double-click rename |
| `check-contents` | Save 500 Unicode rows including off-screen history and preserve an existing destination |
| `check-preferences` | Run `--preferences` without a child process, save a title and a switch, read the title on relaunch, edit the live title and preserve unrelated configuration |
| `check-tabs` | Select by menu after reordering, sample custom title color pixels, reopen a closed tab and reset its color |
| `check-mouse` | Check F10 and Escape via PTY size, tab context actions, and the bytes sent by right-click menu, clipboard and local selection settings |
| `check-restore` | Restore desktop and rooted Taiji tabs from a shared state directory and inspect actual child executables, roots and active tab |
| `check-taiji` | Inspect the shell executable, PTYs and environment for both tabs, then open the image through a descriptor and request another window |

`check-broadcast` also verifies read-only exclusion. `check-history` checks
Kryon's opt-out for scrolling on keystrokes and queries actual PTY dimensions
before zoom, after zoom and after reset. `check-options` also checks the
X11 class and the short and long forms of version and help. `check-close`
checks the confirmation opt-out. `check-layout` measures a saved 91×28 grid
with tabs along each edge and drags vertical tabs. `check-dropdown` also
checks custom positions and dimensions. `check-shortcuts` remaps New Tab,
checks conflict rejection, restarts Terminal and tests clearing and resetting
the shortcut while observing bytes delivered to the shell. It also rebinds
Help, the File menu and direct tab selection, reorders tabs and verifies that
the original F1 and F10 sequences reach the PTY.

## Runtime and integration boundaries

The app builds a single `terminal.zx`. Ziran's `terminal` package owns
sessions, VT emulation and drawing. `clipboard` provides text and file drops,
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

Directory tokens in Taiji reflect the virtual
launch directory. A live virtual directory needs support from the shell.

## Published packages

At the lockfile refresh in `131979b`, the published packages passed the
type check and portable image build. The Linux native build using only
published packages stopped at `file-host.h:465`
because the `ziran/process` bundle at `1ad1cf7634ae3403c762cb43cba128e8b101ba84`
omits `path-host.h`. Its `zx-package.json` also omits `descriptor-ops.h`,
`child-host.h` and `child-ops.h`. The native tests use canonical source links
in `ziran.local.toml`, where the headers exist. The process package needs
those headers included and a new publication before Terminal can refresh its
lock and verify a native package-only build.

## Gaps

The live PTY uses `ziran/terminal/terminal`. Its `poll()` result exposes a
title, exit status and optional clipboard text. The session pool is opaque. New session operations need to be exposed by the C implementation and
the generated `modules/terminal/terminal.d.ts` interface. Window changes need Ziran's desktop host and UI interface.

| Area | Remaining difference or dependency |
| --- | --- |
| Child processes | The public Ziran session interface has no foreground job query, signal delivery to a foreground process group, login-shell argument control or transfer of a live PTY to another window. Undo starts a new shell. `--hold` keeps the output, but relaunching the command in the same VT requires session support. |
| Terminal controls | The session interface needs reset, reset and clear, encoding selection, configurable palette, bell and activity notifications, scroll on output, scrollbar placement and visibility. The standalone engine API does not own the active PTY. |
| Search and selection | The session search accepts a literal string and direction. Find ignores case, wraps and advances by row. Multiple matches on one row, regular expressions, case and word options, rich text copy and desktop-wide primary selection need provider support. |
| Command line | `-e` passes a command string to the configured shell. Xfce parses an argument vector. Kryon accepts `--command=` so Taiji can clear the startup command. Color arguments support `#RRGGBB`. Named colors remain unsupported. |
| Window behavior | Startup geometry estimates cell size. Runtime decoration and fullscreen changes, minimized startup, display selection, window role and startup notification need host support. Drop-down mode lacks a singleton toggle, focus-loss hiding and animation. |
| Input | The X11 Shift+wheel path in `src/zx/ui/view.c` passes a horizontal delta to `zx_ui_scroll_delta` but sends zero for both wheel axes. Ctrl+Shift+wheel zoom is unavailable. |
| Desktop integration | No shared Xfce-style server for routing requests to existing windows. Menu access keys and Shift history keys remain reserved. The checks cover a subset of preferences and VT behavior. The installed Rill check covers the launch, tab and window paths described above. |
