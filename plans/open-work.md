# Open Terminal work

One line per open item: what, where in the code, how to check.

- Release assets: publish `tar.gz`, `.deb` and `.AppImage` from
`.github/workflows/release.yml`, add a `.desktop` and icon install target with a
documented install path, decide custom `TERM`/terminfo versus xterm defaults,
and add changelog/version automation before the first numbered release; check
with `make install` and a staged `DESTDIR` install.
- Multi-window launch semantics for `--window`, single-instance routing with
`--disable-server`, repeated `--drop-down` toggling, and preserving working
directory/title/hold/geometry across mixed `--tab`/`--window` requests:
`src/app/app_launch_options.zi`; covered by `make standalone-window-test`.
- Complete preferences UI (font, colors, scrollback, cursor, command, working
directory, shortcuts, behavior), profile import/export and shortcut remapping:
`src/app/app_profile.zi`, `src/app/app_config.zi`; check with the profile and
config suites in `make pane-ziran-test`.
- Fontconfig-backed glyph fallback beyond the static paths, verified against
box drawing, Powerline, Nerd Font, Greek, Cyrillic, emoji and CJK samples, plus
a glyph smoke workload that fails on tofu: `src/` font modules; run as a new
test beside the widget suite.
- Expand parser/input coverage with real applications and add scenario tests
for bracketed paste, OSC 52, OSC 8, mouse modes, `modifyOtherKeys`, keypad and
application cursor modes, and title/color stacks: `src/engine/`; covered by
`make pane-ziran-test` and `tests/`.
- Repeat the Xvfb benchmark suite on a real desktop without touching the
owner's sessions, and add RSS plus cold/warm startup measurements:
`benchmarks/run-terminal-benchmarks.sh`; keep claims limited to measured
categories.
- The next major performance step is a backend-neutral Kryon terminal-grid
primitive (persistent glyph atlas, retained dirty rows, batched quads), owned
in `kryonlabs/kryon`, not a Terminal-only renderer.
- Rill still owes its host integration of Terminal's Ziran implementation
(native whole-application graphics and complete graphical font fallback):
background in `docs/ZIRAN_MIGRATION.md`; the active Rill task owns it.
