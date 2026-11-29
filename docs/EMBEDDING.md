# Embedding Terminal as a Ziran package

## Embedding as a Ziran package

Terminal is also a Git-backed Ziran package. Add it to an existing application:

```sh
ziran add https://github.com/kryonlabs/terminal.git --name terminal
ziran pkg list terminal
```

Commit the generated `ziran.lock` with the application's manifest. Use
`#import "terminal/terminal"` for the parser, `Terminal`/`Cell` state, scrollback and
owned PTY lifecycle, and `#import "terminal/terminal_pane_widget"` for
native pane types, measurement and input policy. Compose the pane in TSX:

```tsx
import { TerminalPane } from "terminal/tsx/terminal_pane";

const result = TerminalPane({session: session, props: pane});
```

The native drawing operations are package-private. The pane accepts the host's existing
Kryon session and bounds; it creates no window, event loop or application
configuration. `terminal/app_host` is available when embedding the complete tabbed
Terminal application instead of a single pane.

Initialize each state with `terminal_init`, then either `terminal_spawn` for
an owned child or `terminal_resize` and `terminal_feed` for host-supplied
output. Draw it inside the host's `BeginFrame`/`EndFrame`, with `handle_input`
enabled only while the terminal owns keyboard focus. Call `terminal_poll` for
owned children and `terminal_close` when removing a terminal to release its
buffers and supervised child. Display and window lifecycle stay with the host.

For complete captured output in a detached state, `terminal_feed_capture`
normalizes LF to CRLF and can omit the final capture-pane delimiter. Start
with `terminal_init` and `terminal_resize`. Plain text, Unicode and SGR use
batched history transfers on an empty screen; cursor controls, other escape
sequences and existing screen content use the ordinary parser. Owned PTYs
are rejected. The call preserves styles, soft wrapping and the configured
logical history limit, and ordinary `terminal_feed` can continue afterward.
It reserves at most one screen minus one row beyond the history limit while
batching. `make terminal-capture-test` checks parity before and after later
input and resize. `sh scripts/capture-replay.sh` measures allocation, capture
parsing and reflow separately in C from source or saved IR.

For repeated complete snapshots, `terminal_reset_capture` resets a detached
engine while reusing compatible screen and history storage. It clears prior
parser, mode, image and clipboard state before replay, and leaves the prior
capture intact if replacement storage cannot be allocated. It rejects a live
PTY or supervised process. `make terminal-capture-storage-test` checks state
parity and allocation failures from source and saved IR.

For a remote or otherwise host-managed process, set the pane's `write_input`
callback and `input_userdata`; keyboard input is encoded by Terminal and handed to
that callback instead of a local PTY. Hosts that capture input themselves can
call `TerminalPaneHandleInputTo` with a `KeyboardFrame`. Set `scroll_offset`
to the number of history rows above the live screen (zero follows the live
screen); cells retain their ANSI colors and styles while drawing history.

The package also exports `terminal/terminal_keyboard`, `terminal/terminal_pane_keys`,
`terminal/terminal_pane_profile_colors` and `terminal/terminal_clipboard` for hosts that
manage input frames, protocol encoding, colors or clipboard routing directly.
`terminal/terminal_drop` turns a file or folder a host received from a drag
and drop into the text to write as input: `DroppedPathText` single-quotes the
path (escaping quotes inside), adds a separating space, and refuses paths with
control characters such as a newline.
Internal parser modules remain private. Applications should use the same
locked Kryon dependency as Terminal so their session and geometry types are shared.
Hosts that own pointer gestures can call `TerminalPaneLinkAt(terminal,
viewport, col, row, storage)` from `terminal/terminal_pane_widget`; pass a null
viewport for the engine's native history/screen grid. The returned target
borrows `storage`; the host opens it with its platform URL handler.
Local application overrides may name the canonical `kryonlabs/terminal` checkout
in an ignored `ziran.local.toml`; no source copies or sibling module paths are
needed in application code.

`make package-test` adds Terminal by its HTTPS URL to a generated consumer,
then compiles and runs package-qualified imports in C from source and
saved IR. It checks Unicode/ANSI parsing, pane painting through the host's
Kryon session, keyboard encoding and clipboard storage without a desktop
display. The consumer has its own module roots and composes the pane through
its typed TSX component. It checks that private modules and native pane drawing
operations stay unavailable through package-qualified imports.
`TERMINAL_PACKAGE_LOCKED=1 make package-test` checks committed Git packages with
`--locked` after generating the consumer's dependency lock.
