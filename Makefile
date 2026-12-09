ROOT := ../../..
BUILD_DIR ?= $(CURDIR)/build

.PHONY: all check
all:
	mkdir -p $(BUILD_DIR)
	cd $(ROOT) && ./ziran build apps/kryon/terminal/terminal.tsx --target native -o $(abspath $(BUILD_DIR))/terminal

check:
	$(ROOT)/node_modules/.bin/tsc -p tsconfig.json
	cd $(ROOT) && ./ziran check apps/kryon/terminal/terminal.tsx
