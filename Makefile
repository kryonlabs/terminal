ROOT := ../../..
BUILD_DIR ?= $(CURDIR)/build

.PHONY: all zx check
all: zx
	cd $(ROOT) && ./ziran build $(abspath $(BUILD_DIR))/terminal.zx --target native --sdk-from apps/kryon/terminal/terminal.tsx -o $(abspath $(BUILD_DIR))/terminal

zx:
	mkdir -p $(BUILD_DIR)
	cd $(ROOT) && ./ziran build apps/kryon/terminal/terminal.tsx --target zx -o $(abspath $(BUILD_DIR))/terminal.zx

check:
	PATH="$(abspath $(ROOT))/node_modules/.bin:$$PATH" python3 $(ROOT)/tools/check-installed-types.py tsconfig.json
	cd $(ROOT) && ./ziran check apps/kryon/terminal/terminal.tsx
