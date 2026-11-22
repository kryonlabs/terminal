"""Exercise two independent shells through the linked Terminal ZX window."""
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path


def xdotool(*args):
    return subprocess.run(["xdotool", *args], check=True, text=True, capture_output=True, timeout=10).stdout


def wait_for(player, operation, message):
    deadline = time.monotonic() + 15
    while time.monotonic() < deadline:
        if player.poll() is not None:
            raise AssertionError(f"Terminal ZX player exited with status {player.returncode}")
        result = operation()
        if result:
            return result
        time.sleep(0.1)
    raise AssertionError(message)


def visible_window(player):
    try:
        return xdotool("search", "--onlyvisible", "--pid", str(player.pid)).splitlines()[0]
    except (subprocess.CalledProcessError, IndexError):
        return None


def shell_command(text):
    xdotool("type", "--clearmodifiers", "--delay", "32", text)
    xdotool("key", "Return")


def check_output(player, path, expected):
    wait_for(player, lambda: path.exists() and path.read_text() == expected,
             f"Expected {path.name} to contain {expected!r}")


assert os.environ.get("TERMINAL_PRIVATE_XVFB") == "1", "Use make zx-window-test"
binary = Path(sys.argv[1]).resolve(strict=True)
with tempfile.TemporaryDirectory(prefix="terminal-zx-window.", dir=binary.parent) as scratch:
    output = Path(scratch)
    environment = dict(os.environ, TERMINAL_ZX_TEST_DIR=scratch)
    player = subprocess.Popen([binary], env=environment)
    try:
        window = wait_for(player, lambda: visible_window(player), "Terminal ZX window did not open")
        xdotool("windowfocus", "--sync", window)
        shell_command('tab=first; echo "$tab" >"$TERMINAL_ZX_TEST_DIR/first"')
        check_output(player, output / "first", "first\n")

        xdotool("key", "ctrl+shift+t")
        time.sleep(0.3)
        xdotool("windowsize", window, "760", "475")
        shell_command('echo "${tab-second}" >"$TERMINAL_ZX_TEST_DIR/second"')
        check_output(player, output / "second", "second\n")

        xdotool("key", "ctrl+Tab")
        time.sleep(0.3)
        shell_command('echo "$tab" >"$TERMINAL_ZX_TEST_DIR/return"')
        check_output(player, output / "return", "first\n")
        xdotool("key", "ctrl+shift+w")
        time.sleep(0.3)
        shell_command('echo "${tab-remaining}" >"$TERMINAL_ZX_TEST_DIR/remaining"')
        check_output(player, output / "remaining", "remaining\n")

        xdotool("type", "--delay", "32", "false")
        xdotool("key", "ctrl+c")
        time.sleep(0.3)
        shell_command('echo ready >"$TERMINAL_ZX_TEST_DIR/ready"')
        check_output(player, output / "ready", "ready\n")
        shell_command("exit")
    finally:
        player.terminate()
        try:
            player.wait(timeout=5)
        except subprocess.TimeoutExpired:
            player.kill()
            player.wait()

print("Terminal ZX accepted PTY input, resize, tab switching, and Ctrl+C in a private window")
