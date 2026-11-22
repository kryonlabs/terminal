#!/bin/sh
set -eu

cd "$(dirname "$0")/.."
unset DISPLAY WAYLAND_DISPLAY XAUTHORITY DBUS_SESSION_BUS_ADDRESS SESSION_MANAGER
output=${1:-build/linux-$(uname -m)}
mkdir -p "$output"
output=$(CDPATH= cd -- "$output" && pwd)
case "$output" in "$PWD"/build/*) ;; *) echo 'Terminal ZX output must be under build/' >&2; exit 2 ;; esac
ziran=${ZIRAN:-./scripts/ziran.sh}
lock_flag=
if [ ! -f ziran.local.toml ]; then lock_flag=--locked; fi
toolchain=$("$ziran" pkg path ziran $lock_flag)
kryon=$("$ziran" pkg path kryon $lock_flag)
entry=$kryon/src/backend/zx_run.zi
frame=$kryon/src/backend/frame_entry.zi
guest=src/app/app_zx_frame.zi
opus=$kryon/build/opus/libopus/libopus.a
generated=$output/generated/terminal-zx-player
scratch=$(mktemp -d "$output/terminal-zx.XXXXXX")
trap 'rm -rf "$scratch"' EXIT HUP INT TERM

if [ ! -r "$opus" ]; then
    make -j1 -C "$kryon" ZIRAN_DIR="$toolchain" CODEC_JOBS=1 "$opus"
fi

# Ask the compiler for Kryon's resolved module identity. Locked dependencies
# and local overrides can resolve to different package IDs.
mkdir "$scratch/ir"
"$ziran" ir --project $lock_flag --root src --define KRYON_ZX -o "$scratch/ir" "$entry" "$frame"
set -- "$scratch"/ir/*_zx_run.zir
if [ "$#" -ne 1 ] || [ ! -f "$1" ]; then
    echo 'Cannot identify the resolved Kryon ZX frame host' >&2
    exit 1
fi
module=$(basename "$1" _zx_run.zir)
"$ziran" bundle --project $lock_flag --root src --define KRYON_ZX \
    --bind "${module}_frame_entry:ProjectFrame=app_zx_frame:Frame" \
    --entry "${module}_zx_run:main" -o "$scratch/Terminal.zx" "$entry" "$guest" "$frame"

mkdir -p "$generated"
"$ziran" build --project $lock_flag --root src --target=c --prune-stale \
    --define PLATFORM_DESKTOP -o "$generated" src/app/terminal_zx_player.zi
packages=$(pkg-config --libs sdl2 cairo freetype2 pangocairo fontconfig glib-2.0 x11)
"${CC:-cc}" -std=c99 -Wno-main -O2 -ffunction-sections -fdata-sections \
    -I"$toolchain/include" -I"$generated" "$generated"/*.c \
    "$toolchain/build/libziran.a" "$opus" \
    -Wl,--gc-sections $packages -l:libcurl.so.4 -lm -ldl -lpthread \
    -o "$scratch/terminal-zx-player"
"$scratch/terminal-zx-player" --check
mv "$scratch/Terminal.zx" "$output/Terminal.zx"
mv "$scratch/terminal-zx-player" "$output/terminal-zx-player"
