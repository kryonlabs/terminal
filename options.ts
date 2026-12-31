import { finish } from "ziran/process/command";
import { writeBytes } from "ziran/process/streams";
import { utf8 } from "ziran/terminal/engine";

export function optionError(reason: string): void {
  writeBytes(utf8(`Terminal: ${reason}\n`), 2);
  finish({ status: 1, output: "" });
}

const usage = `Usage: terminal [options] [--tab options] [--window options]

A leading --tab adds its tabs to the window in use. --drop-down shows or hides
the open drop-down window.

Session
  -x, --execute PROGRAM [ARGS...]   Run the remaining arguments in this tab
  -e, --command COMMAND             Run a command with the selected shell
  --shell PATH                      Select the shell for this tab
  --working-directory PATH          Set this tab's starting folder
  --default-working-directory PATH  Set the default starting folder
  -H, --hold                        Keep the tab after its command exits
  --active-tab                      Select this tab at startup
  --preferences                     Edit preferences without starting a shell
  --disable-server                  Neither use nor answer other windows
  --restore-session                 Restore saved tabs on plain startup

Appearance
  -T, --title TEXT                  Set the tab title
  --initial-title TEXT              Set the initial title before shell updates
  --dynamic-title-mode MODE         before, after, replace or none
  --color-text COLOR                Set the foreground (name or hex RGB)
  --color-bg COLOR                  Set the background (name or hex RGB)
  --font FONT                       Select a font family and optional point size
  --zoom LEVEL                      Set the zoom level from -7 to 7
  --geometry COLSxROWS[+X+Y]        Request the grid size and window position
  -I, --icon NAME_OR_PATH           Set a theme icon or absolute image path
  --class NAME, --role NAME         Set the X11 window class and role
  --display NAME                    Open this window on another X11 display
  --default-display NAME            Set the display of windows without their own
  --startup-id ID                   Complete this startup notification
  --fullscreen, --maximize, --minimize, --drop-down
  --show-menubar, --hide-menubar, --show-toolbar, --hide-toolbar
  --show-borders, --hide-borders

Information
  -h, --help                        Show these options
  -V, --version                     Show the Terminal version
  --color-table                     Print normal and bright ANSI colors`;

function colorTable(): string {
  let text = "       |       ";
  for (let bg = 40; bg <= 47; bg++) text += `   ${bg}m `;
  for (let row = 0; row < 18; row++) {
    const fg = row < 2 ? row : 30 + ((row - 2) % 8);
    const code = (row >= 10 ? "1;" : "") + String(fg);
    const sample = "     ".slice(code.length) + code + "m ";
    text += "\n" + sample + "|";
    for (let bg = 39; bg <= 47; bg++) {
      text += "\x1b[" + code + (bg === 39 ? "" : ";" + bg) + "m" + sample;
    }
    text += "\x1b[0m";
  }
  return text;
}

export function information(arg: string): void {
  if (arg === "--help" || arg === "-h") finish({ status: 0, output: usage });
  if (arg === "--version" || arg === "-V")
    finish({ status: 0, output: "Terminal Emulator 0.1.0+dev (Ziran ZX)" });
  if (arg === "--color-table") finish({ status: 0, output: colorTable() });
}
