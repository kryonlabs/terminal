ROOT := ../../ziran/ziran
BUILD_DIR ?= $(CURDIR)/build

.PHONY: all zx check
all: zx
	cd $(ROOT) && ./ziran build $(abspath $(BUILD_DIR))/terminal.zx --target native --sdk-from $(CURDIR)/terminal.tsx -o $(abspath $(BUILD_DIR))/terminal

zx:
	mkdir -p $(BUILD_DIR)
	cd $(ROOT) && ./ziran build $(CURDIR)/terminal.tsx --target zx -o $(abspath $(BUILD_DIR))/terminal.zx

check:
	PATH="$(abspath $(ROOT))/node_modules/.bin:$$PATH" python3 $(ROOT)/tools/check-installed-types.py tsconfig.json
	cd $(ROOT) && ./ziran check $(CURDIR)/terminal.tsx

.PHONY: compare
compare:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/xfce.py

.PHONY: check-taiji
check-taiji:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/taiji.py

.PHONY: check-input
check-input:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/input.py

.PHONY: check-taiji-files
check-taiji-files:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/taiji-files.py

.PHONY: check-manager
check-manager:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/manager.py

.PHONY: check-windows
check-windows:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/windows.py

.PHONY: check-contents
check-contents:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/contents.py

.PHONY: check-broadcast
check-broadcast:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/broadcast.py

.PHONY: check-drop
check-drop:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/drop.py

.PHONY: check-history
check-history:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/history.py

.PHONY: check-options
check-options:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/options.py

.PHONY: check-preferences
check-preferences:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/preferences.py

.PHONY: check-close
check-close:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/close.py

.PHONY: check-tabs
check-tabs:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/tabs.py

.PHONY: check-appearance
check-appearance:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/appearance.py

.PHONY: check-dropdown
check-dropdown:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a -s '-screen 0 1280x1024x24' python3 tests/dropdown.py
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a -s '-screen 0 1280x1024x24' python3 tests/dropdown-toggle.py

.PHONY: check-move-tabs
check-move-tabs:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a -s '-screen 0 1280x1024x24' python3 tests/move-tabs.py

.PHONY: check-taiji-windows
check-taiji-windows: all
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a -s '-screen 0 1280x1024x24' python3 tests/taiji-windows.py build/terminal.zx

.PHONY: check-restore
check-restore:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/restore.py

.PHONY: check-mouse
check-mouse:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/mouse.py

.PHONY: check-shortcuts
check-shortcuts:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/shortcuts.py

.PHONY: check-layout
check-layout:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/layout.py

.PHONY: check-search
check-search:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/search.py

.PHONY: check-keys
check-keys:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/keys.py

.PHONY: check-session-controls
check-session-controls:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/session-controls.py

.PHONY: check-selection
check-selection:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/selection.py

.PHONY: check-taiji-selection check-taiji-hosted
check-taiji-selection:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/taiji-selection.py build/terminal.zx

check-taiji-hosted:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/taiji-selection.py ../../taijios/taiji/root/bin/terminal.zx

.PHONY: check-taiji-rill
check-taiji-rill:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS -u SESSION_MANAGER -u TAIJI_ROOT -u TAIJI_DIRECTORY HARMONY_DESKTOP_RECOVERY=0 NO_AT_BRIDGE=1 XMODIFIERS=@im=none xvfb-run -a dbus-run-session -- python3 tests/taiji-selection.py --session

# The comparison starts its own private displays.
.PHONY: check-encoding check-taiji-encoding
check-encoding:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 NO_AT_BRIDGE=1 python3 tests/encoding.py
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/encoding-menu.py

check-taiji-encoding:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a python3 tests/encoding-menu.py build/terminal.zx

.PHONY: check-looks
check-looks:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 python3 tests/looks.py

.PHONY: check-behavior
check-behavior:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 python3 tests/behavior.py

.PHONY: check-vt
check-vt:
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS HARMONY_DESKTOP_RECOVERY=0 xvfb-run -a -s '-screen 0 1280x1024x24' python3 tests/vt.py
