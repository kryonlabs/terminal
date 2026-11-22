# Terminal

The Terminal application of the KryonLabs organization, built on Kryon. Its
canonical checkout is `kryonlabs/terminal`; Kapsule's history belongs here.
README.md documents usage, install and the launch options.

## Layout

| Path | Contents |
| --- | --- |
| `src/terminal.zi`, `src/engine/` | The terminal engine: parser, screen, capture, keyboard |
| `src/app/` | Application modules: config, sessions, launch options, state, input, menus |
| `src/terminal_pane/` | The `TerminalPane` widget hosts embed |
| `src/terminal_clipboard.zi`, `src/terminal_drop.zi`, `src/terminal_pty_linux.zi` | Clipboard, drag-and-drop and PTY transports |
| `tests/` | Focused suites and private-Xvfb window tests |
| `benchmarks/` | Benchmark harness; README.md explains the workloads |
| `docs/` | EMBEDDING.md, COMPATIBILITY.md, VIEWPORT.md, ZIRAN_MIGRATION.md |
| `plans/open-work.md` | Open items, one line each |

## Commands

```sh
scripts/ziran.sh ...       # dependency wrapper; builds the toolchain once
make                       # build; generates native C from the .zi entrypoint
make run
make test                  # full suite, window tests on private Xvfb
make pane-ziran-test       # focused Ziran suites without the application
make standalone-window-test
make package-test          # consumer build with package-qualified imports
make install               # PREFIX=~/.local by default
```

## Pins

- Ziran toolchain: `5db3d3c39425d5dfe4bfe4a84e6f6e2e5a810ad0`
- Kryon: `a66edf19807c221b6f6818e0a54d13c2ad855241`

## Rules

- Keep terminal emulator code here. Do not add Terminal product code, parser
behavior, terminal UI or app state to Kryon; reusable changes belong in
`kryonlabs/kryon`, and only small primitives more than one project needs.
- Use direct names for Terminal APIs and types: `Terminal`, `Cell`, `Session`,
`Palette`. No artificial `Kry*` prefixes.
- Resolve dependencies with `scripts/ziran.sh`, `ziran.toml` and `ziran.lock`;
canonical local paths belong only in ignored `ziran.local.toml` overrides.
- The Ziran migration is finished: `docs/ZIRAN_MIGRATION.md` maps the
maintained modules, and `tests/ziran_migration_test.sh` rejects restored
legacy files.
- Run display-affecting tests only on a private Xvfb display with inherited
`DISPLAY` and `WAYLAND_DISPLAY` scrubbed. Keep `make test` and `make all`
green from a clean checkout.
- Commit as Waozi <waozi@proton.me>; ordinary changes stay in CHANGELOG's
`Unreleased` section.
