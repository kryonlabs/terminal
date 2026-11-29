#!/bin/sh
# Generated consumer output, not a checkout or a copy of Terminal product code.
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$root"
unset DISPLAY WAYLAND_DISPLAY XAUTHORITY DBUS_SESSION_BUS_ADDRESS ENV BASH_ENV
ziran=${ZIRAN:-"$root/scripts/ziran.sh"}
locked=${TERMINAL_PACKAGE_LOCKED:-0}
if test "$locked" = 1 && test -f ziran.local.toml; then
    echo 'Terminal: the locked package test requires a checkout without local overrides.' >&2
    exit 1
fi
if ! git_root=$(git rev-parse --show-toplevel 2>/dev/null) || test "$git_root" != "$root"; then
    echo 'Terminal: the package consumer test requires the actual Terminal Git checkout.' >&2
    exit 1
fi
revision=$(git rev-parse --verify HEAD)
lock_flags=
if test ! -f ziran.local.toml; then lock_flags=--locked; fi
compiler=$("$ziran" pkg path ziran $lock_flags)/build/bin/ziran
kryon=$("$ziran" pkg path kryon $lock_flags)
mkdir -p build/ziran
work=$(mktemp -d "$root/build/ziran/package-test.XXXXXX")
trap 'rm -rf "$work"' EXIT HUP INT TERM
mkdir -p "$work/src"
cp tests/package_consumer.zi "$work/src/consumer.zi"
cp tests/package_consumer_view.tsx "$work/src/consumer_view.tsx"
cp tests/terminal_pane_widget_host.zi tests/terminal_clipboard_host.zi "$work/src/"
python3 - "$work" "$root" "$compiler" "$kryon" "$revision" "$locked" <<'PYTEST'
import json
import pathlib
import sys
import tomllib

work, terminal, compiler, kryon, revision, locked = sys.argv[1:]
work = pathlib.Path(work)
terminal = pathlib.Path(terminal)
manifest = tomllib.loads((terminal / 'ziran.toml').read_text())
with (work / 'ziran.toml').open('w') as output:
    output.write('[package]\nname = "terminal_consumer"\n'
                 'entry = "src/consumer.zi"\nmodule_roots = ["src"]\n')
    for section, source in (
        ('toolchain', manifest['toolchain']),
        ('dependencies.kryon', manifest['dependencies']['kryon']),
        ('dependencies.terminal', {'git': 'https://git.waozi.xyz/kryonlabs/terminal.git', 'ref': revision}),
    ):
        output.write(f'\n[{section}]\n'
                     f'git = {json.dumps(source["git"])}\n'
                     f'ref = {json.dumps(source["ref"])}\n')
if locked != '1':
    toolchain = str(pathlib.Path(compiler).parents[2])
    (work / 'ziran.local.toml').write_text('[overrides]\n' + ''.join(
        f'{name} = {json.dumps(value)}\n'
        for name, value in [('ziran', toolchain), ('terminal', str(terminal)), ('kryon', kryon)]))
PYTEST
cd "$work"
consumer_flags=
if test "$locked" = 1; then
    "$compiler" lock
    consumer_flags=--locked
else
    # This fixture tests the working sources and their already-resolved dependencies.
    "$compiler" lock --offline
fi
python3 - "$revision" "$locked" <<'PY'
import json
import sys
with open('ziran.lock') as source:
    lock = json.load(source)
resolved = next(p['commit'] for p in lock['packages'] if p['name'] == 'terminal')
if sys.argv[2] == '1' and resolved != sys.argv[1]:
    raise SystemExit('Terminal consumer did not resolve the checked-out release commit')
print('terminal consumer dependency:', resolved)
PY
"$compiler" check --project $consumer_flags src/consumer.zi
printf '%s\n' '#import "terminal/terminal_pane_render"' > src/private.zi
if "$compiler" check --project $consumer_flags src/private.zi > private.log 2>&1; then
    echo 'An external host imported a private Terminal module' >&2
    exit 1
fi
rg -q 'is not exported by a direct dependency' private.log
printf '%s\n' 'Pane :: #import "terminal/terminal_pane_widget";' \
    'Draw :: () { unused Pane.DrawTerminalPane; }' > src/private.zi
if "$compiler" check --project $consumer_flags src/private.zi > private.log 2>&1; then
    echo 'An external application imported native Terminal pane composition' >&2
    exit 1
fi
rg -q 'package-private' private.log
"$compiler" ir --project $consumer_flags --entry consumer:main -o ir src/consumer.zi
for form in source saved; do
    input=src/consumer.zi
    if test "$form" = saved; then input=ir/consumer.zir; fi
    "$compiler" build --project $consumer_flags --target=c --entry consumer:main --exe -o "$form-c" "$input"
    timeout --kill-after=2s 15s "./$form-c/consumer"
done
echo 'External Terminal package consumer passed C from source and saved IR'
