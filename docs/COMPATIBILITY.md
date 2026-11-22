# Terminal compatibility

What Terminal parses and renders today. Each listed behavior is implemented
and covered by the focused suites (`make pane-ziran-test`) and the benchmark
workloads in `benchmarks/`.

Terminal graphics and compatibility:

- Sixel images are decoded from DCS sequences and rendered inline in the
  terminal viewport.
- DEC special graphics character sets are mapped to Unicode line-drawing
  characters for ncurses-style terminal UIs.
- Insert/replace mode (`CSI 4 h/l`) is supported, including terminal mode
  reports.
- ANSI newline mode (`CSI 20 h/l`) controls whether LF/VT/FF also return to
  column zero, including terminal mode reports.
- SGR rendering covers bold, faint, italic, underline, underline color, blink,
  inverse, conceal, strike, overline, indexed colors, and truecolor.
- Application cursor-key mode covers arrow keys plus Home/End, including
  modified Home/End sequences.
- Function-key output covers F1-F24 with xterm-style modifier sequences, and
  XTGETTCAP advertises those emitted key capabilities.
- Application keypad mode covers digits, operators, center/corner keys, and
  Enter, with matching XTGETTCAP keypad capability reports.
- Printable-key input maps Ctrl letters and common Ctrl punctuation, including
  `Ctrl+/` and `Ctrl+-`, to terminal control bytes, with Alt preserved as an
  ESC prefix.
- xterm `modifyOtherKeys` mode (`CSI > 4 ; n m`) is supported for modified
  printable-key reporting, including the xterm disable sequence (`CSI > 4 n`).
- Mouse reporting covers X10, normal, button-event, any-event, SGR coordinates,
  SGR-Pixels coordinates, UTF-8 coordinates, urxvt coordinates, wheel events,
  motion events, and modifier bits.
- Cursor save/restore keeps cursor position, rendition, active character set,
  origin/wrap mode, insert mode, and hyperlink state.
- Alternate-screen mode presents only the alternate grid while preserving normal
  scrollback for restoration after full-screen apps exit.
- xterm alternate-scroll mode (`DECSET 1007`) sends wheel movement as cursor
  keys in the alternate screen when mouse reporting is not active.
- xterm focus reporting (`DECSET 1004`) sends focus changes for both window
  focus and active-tab changes.
- 8-bit C1 CSI/OSC/DCS plus IND/NEL/HTS/RI controls are parsed, and APC/PM/SOS
  control strings are ignored so their payloads do not leak into the terminal
  grid.
- BEL triggers a short theme-colored visual bell without writing text into the
  terminal grid.
- CAN/SUB cancel active control sequences and return the parser to text mode.
- Common CSI aliases are supported, including horizontal/vertical relative
  moves, horizontal absolute moves, and repeat preceding graphic character.
- DECSTR soft reset (`CSI ! p`) resets terminal modes, margins, rendition, and
  character sets without clearing the visible grid.
- DECRQSS status-string reports answer SGR, scroll-margin, cursor-style, and
  character-protection queries with valid DCS responses.
- XTGETTCAP (`DCS + q`) reports the terminal name, color capabilities, and the
  special-key sequences Terminal actually emits.
- Horizontal tab set/clear controls are supported, including clearing all tab
  stops for terminal UI alignment.
- DEC private cursor-position reports and DEC screen-alignment test are
  handled.
- DEC private cursor visibility and blink modes are reported and rendered.
- DECSCUSR cursor-shape controls distinguish blinking and steady block,
  underline, and bar cursors.
- XTWINOPS text-area and screen character-size reports return the active
  terminal grid dimensions.
- VT next-line and DECID escape controls are handled.
- OSC palette queries return xterm-style indexed responses and fall back to the
  built-in 256-color palette when a color has not been overridden.
- OSC color parsing accepts compact and wide X-style hash forms in addition to
  `rgb:` values.
- OSC dynamic colors cover default foreground/background, cursor, selection
  background, selection foreground, and indexed palette entries.
- OSC title handling distinguishes window and icon titles, and includes
  target-aware save/restore stack controls for terminal programs that
  temporarily replace titles.
- OSC 52 clipboard sequences can set the host clipboard and answer bounded
  clipboard queries from the current host clipboard.
- Terminal foreground, background, and cursor-color resets return to the
  resolved Kryon/system theme colors unless the profile explicitly overrides
  them.
- Sixel color registers, RGB/HLS color definitions, raster attributes, repeat
  commands, row advance, carriage return, transparency, 7-bit DCS, and 8-bit
  DCS/ST are supported.
- Erase-line, erase-display, reset, alternate-screen clear, scrolling, and
  scrollback eviction keep sixel images attached to the terminal content.
