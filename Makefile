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
