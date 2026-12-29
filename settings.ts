import { shortcuts, validStroke } from "./shortcuts";
import { information, optionError } from "./options";
import { knownEncoding, localeEncoding } from "./encodings";
import { trim } from "ziran/text/ascii";
import type { Profile } from "ziran/terminal/terminal";
import { parseColor, measure, capabilities, readConfig, writeConfig } from "ziran/terminal/terminal";
import { argv, env } from "ziran/process/command";

export interface Setting {
  key: string;
  label: string;
  initial: string;
  hint?: string;
  action?: string;
}

export const settings: Setting[] = [
  { key: "shell", label: "Shell", initial: env("SHELL") || "/bin/sh" },
  { key: "working_directory", label: "Working directory", initial: "" },
  {
    key: "restore_session",
    label: "Restore previous tabs on startup",
    initial: "false"
  },
  { key: "encoding", label: "Default character encoding", initial: localeEncoding() },
  { key: "login_shell", label: "Run shell as a login shell", initial: "false" },
  { key: "confirm_job", label: "Confirm closing a running job", initial: "true" },
  { key: "visual_bell", label: "Show visual bell", initial: "false" },
  { key: "notify_activity", label: "Mark activity in other tabs", initial: "false" },
  { key: "scroll_on_output", label: "Scroll on output", initial: "false" },
  { key: "scrollbar", label: "Scrollbar position", initial: "right", hint: "left, right or hidden" },
  { key: "palette", label: "ANSI palette", initial: "", hint: "16 comma-separated #RRGGBB colors or empty for defaults" },
  { key: "command", label: "Startup command", initial: "" },
  {
    key: "terminal_font",
    label: "Terminal font",
    initial: "monospace",
    hint: "Font family or absolute font file path"
  },
  { key: "font_size", label: "Font size", initial: "16", hint: "8–72 pixels" },
  {
    key: "scrollback",
    label: "Scrollback",
    initial: "5000",
    hint: "Number of lines to retain, up to 100000"
  },
  { key: "scroll_on_keystroke", label: "Scroll on keystroke", initial: "true" },
  { key: "unlimited_scrollback", label: "Unlimited scrollback", initial: "false" },
  { key: "terminal_foreground", label: "Foreground color", initial: "#ffffff" },
  { key: "terminal_background", label: "Background color", initial: "#000000" },
  {
    key: "background_image",
    label: "Background image",
    initial: "",
    hint: "Enter an image path or leave blank to clear it"
  },
  {
    key: "background_opacity",
    label: "Background opacity",
    initial: "100",
    hint: "Enter a percentage from 0 to 100"
  },
  { key: "terminal_cursor", label: "Cursor color", initial: "#ffffff" },
  {
    key: "terminal_selection_foreground",
    label: "Selection foreground",
    initial: "#000000"
  },
  {
    key: "terminal_selection_background",
    label: "Selection background",
    initial: "#a7ccf5"
  },
  {
    key: "cursor_style",
    label: "Cursor style",
    initial: "block",
    hint: "block, underline or bar"
  },
  {
    key: "initial_title",
    label: "Initial title",
    initial: "Terminal",
    hint: "%d, %D, %w or %#"
  },
  {
    key: "dynamic_title_mode",
    label: "Dynamic title mode",
    initial: "append",
    hint: "replace, prepend, append or ignore"
  },
  {
    key: "backspace_binding",
    label: "Backspace key",
    initial: "auto",
    hint: "auto, control-h, ascii-delete or escape-sequence"
  },
  {
    key: "delete_binding",
    label: "Delete key",
    initial: "auto",
    hint: "auto, control-h, ascii-delete or escape-sequence"
  },
  { key: "allow_bold", label: "Allow bold text", initial: "true" },
  {
    key: "ambiguous_width_wide",
    label: "Ambiguous character width",
    initial: "narrow",
    hint: "narrow or wide"
  },
  { key: "auto_hide_mouse", label: "Auto-hide mouse", initial: "false" },
  { key: "confirm_close", label: "Confirm closing multiple tabs", initial: "true" },
  { key: "warn_paste", label: "Warn before multiline paste", initial: "true" },
  {
    key: "right_click_action",
    label: "Right-click action",
    initial: "menu",
    hint: "menu, clipboard, selection or copy"
  },
  { key: "middle_click_opens_uri", label: "Open links with middle click", initial: "false" },
  { key: "copy_on_select", label: "Copy on select", initial: "false" },
  { key: "cursor_blink", label: "Blink cursor", initial: "true" },
  { key: "cycle_tabs", label: "Cycle tabs", initial: "true" },
  { key: "show_menubar", label: "Show menubar in new windows", initial: "true" },
  { key: "show_toolbar", label: "Show toolbar in new windows", initial: "false" },
  { key: "show_borders", label: "Show window borders", initial: "true" },
  { key: "default_geometry", label: "Default window size", initial: "80x24", hint: "Columns x rows, for example 80x24" },
  { key: "tab_position", label: "Tab position", initial: "top", hint: "top, bottom, left or right" },
  { key: "slim_tabs", label: "Slim tabs", initial: "false" },
  { key: "tab_close_buttons", label: "Show tab close buttons", initial: "true" },
  { key: "new_tab_adjacent", label: "Open new tabs next to current tab", initial: "false" },
  { key: "maximize_default", label: "Maximize new windows", initial: "false" },
  { key: "dropdown_width", label: "Drop-down width (%)", initial: "80", hint: "10–100" },
  { key: "dropdown_height", label: "Drop-down height (%)", initial: "50", hint: "10–100" },
  { key: "dropdown_position", label: "Drop-down horizontal position (%)", initial: "50", hint: "0 (left) to 100 (right)" },
  { key: "dropdown_position_vertical", label: "Drop-down vertical position (%)", initial: "0", hint: "0 (top) to 100 (bottom)" },
  { key: "dropdown_opacity", label: "Drop-down opacity (%)", initial: "100", hint: "0–100, with a compositing window manager" },
  { key: "dropdown_animation_time", label: "Drop-down animation time (ms)", initial: "0", hint: "0 (none) to 500" },
  { key: "dropdown_keep_open", label: "Keep drop-down open without focus", initial: "false" },
  { key: "dropdown_toggle_focus", label: "Focus an open drop-down instead of hiding it", initial: "false" },
  { key: "dropdown_move_to_active", label: "Open drop-down on the monitor in use", initial: "true" },
  { key: "dropdown_parameters_once", label: "Never add tabs to an open drop-down", initial: "false" },
  { key: "dropdown_keep_above", label: "Keep drop-down above other windows", initial: "true" },
  { key: "dropdown_always_show_tabs", label: "Always show tabs in drop-down", initial: "true" },
  { key: "dropdown_show_borders", label: "Show drop-down window borders", initial: "false" },
  { key: "always_show_tabs", label: "Always show tabs", initial: "false" },
  { key: "middle_click_closes_tab", label: "Middle click closes tab", initial: "true" },
  {
    key: "disable_menu_mnemonics",
    label: "Disable menu access keys",
    initial: "false"
  },
  {
    key: "disable_menu_shortcut",
    label: "Disable F10 menu shortcut",
    initial: "false"
  },
  { key: "disable_help_shortcut", label: "Disable F1 help shortcut", initial: "false" }
];

for (let i = 0; i < shortcuts.length; i++) settings.push(shortcuts[i]);

export interface LaunchTab {
  shell: string;
  cwd: string;
  command: string;
  direct?: boolean;
  title: string;
  titleColor?: string;
  hold: boolean;
  initialTitle?: string;
  titleMode?: string;
  foreground?: string;
  background?: string;
  // Empty follows the default character encoding.
  encoding?: string;
}

export interface Launch {
  tabs: LaunchTab[];
  windows: string[][];
  // Open windows may answer this launch and later ones.
  server: boolean;
  // Add the tabs to the window that had the focus last.
  reuse: boolean;
  // The name under which another window sends a running tab.
  receive?: string;
  activeTab: number;
  zoom: number;
  sessionEligible: boolean;
  menubar: boolean;
  toolbar: boolean;
  width: number;
  height: number;
  dropdown: boolean;
  borders: boolean;
  maximize: boolean;
  fullscreen: boolean;
  minimize: boolean;
  windowClass?: string;
  role?: string;
  startupId?: string;
  display?: string;
  icon?: string;
  offsetX?: string;
  offsetY?: string;
  preferences: boolean;
}

const overrides: Record<string, string> = {};
const configured: Record<string, string> = {};

export function decode(text: string): string {
  let result = "";
  for (let i = 0; i < text.length; i++) {
    let character = text.charAt(i);
    if (character === "\\" && i + 1 < text.length) {
      character = text.charAt(++i);
      if (character === "t") {
        character = "\t";
      }
      if (character === "n") {
        character = "\n";
      }
      if (character === "r") {
        character = "\r";
      }
    }
    result += character;
  }
  return result;
}

export function encode(text: string): string {
  let result = "";
  for (let i = 0; i < text.length; i++) {
    const character = text.charAt(i);
    if (character === "\\") {
      result += "\\\\";
    } else if (character === "\t") {
      result += "\\t";
    } else if (character === "\n") {
      result += "\\n";
    } else if (character === "\r") {
      result += "\\r";
    } else {
      result += character;
    }
  }
  return result;
}

function configLines(text: string): string[] {
  const lines: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (text.charAt(i) === "\n") {
      lines.push(text.slice(start, i));
      start = i + 1;
    }
  }
  if (start < text.length) {
    lines.push(text.slice(start));
  }
  return lines;
}

// Taiji shares the desktop profile. A file named there belongs to the desktop,
// so a guest keeps its own background image and terminal font.
function storedKey(key: string): string {
  return env("TAIJI_ROOT") && (key === "background_image" || key === "terminal_font")
    ? "taiji_" + key
    : key;
}

function loadConfig(): void {
  const lines = configLines(readConfig() ?? "");
  for (let i = 0; i < lines.length; i++) {
    const line = trim(lines[i]);
    const separator = line.indexOf("=");
    if (separator < 1 || line.charAt(0) === "#") {
      continue;
    }
    const stored = trim(line.slice(0, separator));
    const entry = findSetting(stored.slice(0, 6) === "taiji_" ? stored.slice(6) : stored);
    const text = decode(trim(line.slice(separator + 1)));
    if (!entry || !validate(entry, text)) continue;
    // A desktop font family still applies to a guest without its own font.
    const inherited = stored === "terminal_font" && text.charAt(0) !== "/" &&
      configured[stored] === undefined;
    if (storedKey(entry.key) === stored || inherited) configured[entry.key] = text;
  }
}

export function findSetting(key: string): Setting | undefined {
  for (let i = 0; i < settings.length; i++) {
    if (settings[i].key === key) {
      return settings[i];
    }
  }
  return undefined;
}

export function value(key: string): string {
  const entry = findSetting(key);
  return entry ? (overrides[key] ?? configured[key] ?? entry.initial) : "";
}

export function lowerAscii(text: string): string {
  let result = "";
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    result +=
      code >= 65 && code <= 90 ? String.fromCharCode(code + 32) : text.charAt(i);
  }
  return result;
}

export function save(key: string, text: string): boolean {
  const contents = readConfig();
  if (contents === null) {
    return false;
  }
  const lines = configLines(contents);
  const stored = storedKey(key);
  const replacement = `${stored}=${encode(text)}\n`;
  let output = "";
  let replaced = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const separator = line.indexOf("=");
    if (separator > 0 && trim(line.slice(0, separator)) === stored) {
      if (!replaced) {
        output += replacement;
      }
      replaced = true;
    } else {
      output += line + "\n";
    }
  }
  if (!replaced) {
    output += replacement;
  }
  if (!writeConfig(output)) {
    return false;
  }
  configured[key] = text;
  overrides[key] = text;
  return true;
}

export function color(text: string): number {
  if (text.length !== 7 || text.charAt(0) !== "#") {
    return -1;
  }
  let result = 0;
  for (let i = 1; i < text.length; i++) {
    const digit = "0123456789abcdef".indexOf(lowerAscii(text.charAt(i)));
    if (digit < 0) {
      return -1;
    }
    result = result * 16 + digit;
  }
  return result;
}

export function validate(entry: Setting, text: string): boolean {
  if (entry.action) return validStroke(text);
  if (entry.initial.charAt(0) === "#") {
    return color(text) >= 0;
  }
  if (entry.key === "font_size" || entry.key === "scrollback") {
    const n = Number(text);
    return (
      text !== "" &&
      Math.floor(n) === n &&
      (entry.key === "font_size" ? n >= 8 && n <= 72 : n >= 0 && n <= 100000)
    );
  }
  if (entry.initial === "true" || entry.initial === "false") {
    return text === "true" || text === "false";
  }
  if (entry.key === "encoding") return knownEncoding(text) !== "";
  if (entry.key === "scrollbar") return text === "left" || text === "right" || text === "hidden";
  if (entry.key === "palette") {
    if (!text) return true;
    const colors = text.split(",");
    if (colors.length !== 16) return false;
    for (let i = 0; i < colors.length; i++) if (color(trim(colors[i])) < 0) return false;
    return true;
  }
  if (entry.key === "tab_position") {
    return text === "top" || text === "bottom" || text === "left" || text === "right";
  }
  if (entry.key === "default_geometry") {
    const parts = text.split("x");
    if (parts.length !== 2) return false;
    for (let i = 0; i < 2; i++) {
      const n = Number(parts[i]);
      if (!(n > 0 && n <= 4096 && Math.floor(n) === n && String(n) === parts[i])) return false;
    }
    return true;
  }
  if (entry.key === "right_click_action") {
    return text === "menu" || text === "clipboard" || text === "selection" || text === "copy";
  }
  if (entry.key === "cursor_style") {
    return text === "block" || text === "underline" || text === "bar";
  }
  if (entry.key === "ambiguous_width_wide") {
    return text === "narrow" || text === "wide";
  }
  if (entry.key === "background_image") {
    return true;
  }
  if (entry.key === "background_opacity" || entry.key.slice(0, 9) === "dropdown_") {
    const percent = Number(text);
    const min = entry.key === "dropdown_width" || entry.key === "dropdown_height" ? 10 : 0;
    const max = entry.key === "dropdown_animation_time" ? 500 : 100;
    return text !== "" && Math.floor(percent) === percent && percent >= min && percent <= max;
  }
  if (entry.key === "dynamic_title_mode") {
    return (
      text === "replace" || text === "prepend" || text === "append" || text === "ignore"
    );
  }
  if (entry.key === "backspace_binding" || entry.key === "delete_binding") {
    return (
      text === "auto" ||
      text === "control-h" ||
      text === "ascii-delete" ||
      text === "escape-sequence"
    );
  }
  return entry.key === "working_directory" || entry.key === "command" || text !== "";
}

export function profile(
  zoom: number,
  tab: LaunchTab,
  changedKey = "",
  changedValue = ""
): Profile {
  function get(key: string): string {
    return key === changedKey ? changedValue : value(key);
  }
  const shape = get("cursor_style");
  const bar = get("scrollbar");
  const palette: number[] = [];
  if (get("palette")) {
    const colors = get("palette").split(",");
    for (let i = 0; i < colors.length; i++) palette.push(color(trim(colors[i])));
  }
  return {
    font: get("terminal_font"),
    size: Math.max(8, Math.min(72, Number(get("font_size")) + zoom)),
    history: get("unlimited_scrollback") === "true" ? -1 : Number(get("scrollback")),
    foreground: parseColor(tab.foreground || get("terminal_foreground")),
    background: parseColor(tab.background || get("terminal_background")),
    cursor: color(get("terminal_cursor")),
    selectionForeground: color(get("terminal_selection_foreground")),
    selectionBackground: color(get("terminal_selection_background")),
    cursorShape: shape === "underline" ? 2 : shape === "bar" ? 3 : 1,
    palette,
    scrollbar: bar === "left" ? "left" : bar === "hidden" ? "hidden" : "right",
    scrollOnOutput: get("scroll_on_output") === "true",
    allowBold: get("allow_bold") === "true",
    ambiguousWidthWide: get("ambiguous_width_wide") === "wide"
  };
}

// Another program here would run outside the guest root.
function guestShell(): string {
  const shell = env("SHELL") || "";
  if (!shell) optionError("Taiji requires SHELL to name its guest shell.");
  return shell;
}

export function defaultTab(cwd: string): LaunchTab {
  return {
    shell: env("TAIJI_ROOT") ? guestShell() : value("shell"),
    cwd: cwd || (env("TAIJI_ROOT") ? env("TAIJI_DIRECTORY") || "" : value("working_directory")),
    command: env("TAIJI_ROOT") ? "" : value("command"),
    title: "",
    hold: false
  };
}

export function shellQuote(word: string): string {
  let result = "'";
  for (let i = 0; i < word.length; i++) {
    const character = word.charAt(i);
    result += character === "'" ? "'\\''" : character;
  }
  return result + "'";
}

function configKey(flag: string): string {
  let key = "";
  for (let i = 2; i < flag.length; i++) {
    key += flag.charAt(i) === "-" ? "_" : flag.charAt(i);
  }
  return key;
}

export function verticalTabs(): boolean {
  const edge = value("tab_position");
  return edge === "left" || edge === "right";
}

function geometry(launch: Launch, spec: string, fontSize: number): void {
  const text = spec.charAt(0) === "=" ? spec.slice(1) : spec;
  let x = -1;
  let y = -1;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    if (ch === "+" || ch === "-") {
      if (x < 0) x = i;
      else if (y < 0) y = i;
      else return;
    } else if (ch !== "x" && "0123456789".indexOf(ch) < 0) return;
  }
  const grid = x < 0 ? text : text.slice(0, x);
  if (grid) {
    const times = grid.indexOf("x");
    const columns = Number(grid.slice(0, times));
    const rows = Number(grid.slice(times + 1));
    if (times <= 0 || !(columns > 0 && rows > 0)) return;
    const tabs = launch.tabs.length > 1 || value("always_show_tabs") === "true";
    const side = tabs && verticalTabs();
    const tabHeight = value("slim_tabs") === "true" ? 25 : 32;
    const bars = (launch.menubar ? 27 : 0) + (launch.toolbar ? 27 : 0) +
      (tabs && !side ? tabHeight : 0);
    if (capabilities().drawing) {
      const cell = measure(value("terminal_font"), fontSize);
      if (!cell) optionError("Could not measure the configured terminal font.");
      if (cell) {
        const track = value("scrollbar") === "hidden" ? 0 : 12;
        launch.width = Math.min(4096, columns * cell.width + 8 + track + (side ? 156 : 0));
        launch.height = Math.min(4096, rows * cell.height + 8 + bars);
      }
    }
  }
  if (x >= 0 && y > x + 1 && y + 1 < text.length && text.indexOf("x", x) < 0) {
    launch.offsetX = text.slice(x, y);
    launch.offsetY = text.slice(y);
  }
}

// The Ziran CLI names the process after the image. Direct runners, including
// Taiji, pass the image path or its /proc/self/fd descriptor as the next word.
export function launchWords(): string[] {
  const args = argv();
  if (args.length < 2) return args;
  const runner = args[0].slice(args[0].lastIndexOf("/") + 1);
  if ((runner === "ziran-run" || runner === "ziran-ui" || args[0] === "/proc/self/exe") &&
      (args[1].slice(-3) === ".zx" || args[1].slice(0, 14) === "/proc/self/fd/"))
    return args.slice(1);
  return args;
}

export function launchOptions(): Launch {
  loadConfig();
  let tab = defaultTab("");
  const launch: Launch = {
    tabs: [tab],
    windows: [],
    server: true,
    reuse: false,
    activeTab: -1,
    zoom: 0,
    sessionEligible: tab.command === "",
    preferences: false,
    menubar: value("show_menubar") === "true",
    toolbar: value("show_toolbar") === "true",
    width: 820,
    height: 491,
    dropdown: false,
    borders: value("show_borders") === "true",
    maximize: value("maximize_default") === "true",
    fullscreen: false,
    minimize: false
  };
  let requestedGeometry = "";
  let defaultDisplay = "";
  let defaultDirectory = "";
  let explicitDirectory = false;
  const args = launchWords();
  for (let i = 1; i < args.length; i++) {
    let arg = args[i];
    if (arg === "--") break;
    if (arg === "--disable-server") {
      launch.server = false;
      continue;
    }
    // Short options may be joined, e.g. -HTBuild or -Hx PROGRAM ARGS.
    // Only parse the current word. Values and the tail after -x are literal.
    if (arg.slice(0, 2) === "-H" && arg.length > 2) {
      tab.hold = true;
      launch.sessionEligible = false;
      let n = 2;
      while (arg.charAt(n) === "H") n++;
      if (n === arg.length) continue;
      arg = "-" + arg.slice(n);
    }
    information(arg);
    const shortValue = arg.length > 2 && arg.charAt(0) === "-" &&
      "TeI".indexOf(arg.charAt(1)) >= 0;
    const separator = shortValue ? -1 : arg.indexOf("=");
    const flag = shortValue ? arg.slice(0, 2) : separator < 0 ? arg : arg.slice(0, separator);
    if (flag === "--restore-session" && separator < 0) {
      overrides["restore_session"] = "true";
      continue;
    }
    if (arg === "--window" && i > 1) {
      launch.sessionEligible = false;
      const next: string[] = [];
      if (defaultDirectory)
        next.push("--default-working-directory=" + defaultDirectory);
      // The window inherits this one's display unless told otherwise.
      if (defaultDisplay || launch.display)
        next.push("--default-display=" + (defaultDisplay || env("DISPLAY") || ""));
      for (let n = i + 1; n < args.length; n++) next.push(args[n]);
      launch.windows.push(next);
      break;
    }
    if (arg === "--window" || (arg === "--tab" && i === 1)) {
      launch.sessionEligible = false;
      launch.reuse = arg === "--tab";
      continue;
    }
    if (flag === "--tab") {
      launch.sessionEligible = false;
      tab = defaultTab(defaultDirectory);
      explicitDirectory = false;
      launch.tabs.push(tab);
      continue;
    }
    if (flag === "--active-tab") {
      launch.sessionEligible = false;
      launch.activeTab = launch.tabs.length - 1;
      continue;
    }
    if (flag === "-x" || flag === "--execute") {
      if (separator >= 0 || i + 1 === args.length)
        optionError(`${flag} requires a separate command and its arguments.`);
      launch.sessionEligible = false;
      let command = "";
      for (let n = i + 1; n < args.length; n++) {
        command += (n > i + 1 ? " " : "") + shellQuote(args[n]);
      }
      tab.command = command;
      tab.direct = true;
      break;
    }
    if (arg === "--preferences") {
      launch.preferences = true;
      launch.sessionEligible = false;
      continue;
    }
    if (flag === "--drop-down") {
      launch.dropdown = true;
      launch.borders = value("dropdown_show_borders") === "true";
      launch.menubar = false;
      launch.toolbar = false;
      continue;
    }
    if (flag === "--hide-borders" || flag === "--show-borders") {
      launch.borders = flag === "--show-borders";
      continue;
    }
    if (flag === "--maximize") {
      launch.maximize = true;
      continue;
    }
    if (flag === "--fullscreen") {
      launch.fullscreen = true;
      continue;
    }
    if (flag === "--minimize") {
      launch.minimize = true;
      continue;
    }
    if (flag === "--hold" || flag === "-H") {
      launch.sessionEligible = false;
      tab.hold = true;
      continue;
    }
    if (flag === "--hide-menubar" || flag === "--show-menubar") {
      launch.menubar = flag === "--show-menubar";
      continue;
    }
    if (flag === "--hide-toolbar" || flag === "--show-toolbar") {
      launch.toolbar = flag === "--show-toolbar";
      continue;
    }
    if (
      flag === "--no-unlimited-scrollback" ||
      (flag === "--unlimited-scrollback" && separator < 0)
    ) {
      overrides["unlimited_scrollback"] =
        flag === "--unlimited-scrollback" ? "true" : "false";
      continue;
    }
    const setting =
      flag === "--ambiguous-width" ? "ambiguous_width_wide" :
      flag.slice(0, 2) === "--" ? configKey(flag) : "";
    const entry = findSetting(setting);
    if (
      entry ||
      flag === "--class" ||
      flag === "--role" ||
      flag === "--startup-id" ||
      flag === "--receive-tab" ||
      flag === "--display" ||
      flag === "--default-display" ||
      flag === "--icon" ||
      flag === "-I" ||
      flag === "--default-working-directory" ||
      flag === "--initial-title" ||
      flag === "--color-text" ||
      flag === "--color-bg" ||
      flag === "--zoom" ||
      flag === "--font" ||
      flag === "--title" ||
      flag === "-T" ||
      flag === "--command" ||
      flag === "-e" ||
      flag === "--geometry"
    ) {
      if (!shortValue && separator < 0 && i + 1 === args.length)
        optionError(`${flag} requires a value.`);
      const text = shortValue ? arg.slice(2) : separator < 0 ? args[++i] : arg.slice(separator + 1);
      if (flag === "--class") {
        if (text) launch.windowClass = text;
      } else if (flag === "--role") {
        launch.role = text || undefined;
      } else if (flag === "--receive-tab") {
        launch.receive = text;
        launch.sessionEligible = false;
      } else if (flag === "--startup-id") {
        launch.startupId = text || undefined;
      } else if (flag === "--display" || flag === "--default-display") {
        if (env("TAIJI_ROOT") && text !== env("DISPLAY"))
          optionError(`${flag} must name the current display in Taiji.`);
        if (flag === "--display") launch.display = text || undefined;
        else defaultDisplay = text;
      } else if (flag === "--icon" || flag === "-I") {
        launch.icon = text;
      } else if (flag === "--shell") {
        if (env("TAIJI_ROOT") && text !== guestShell())
          optionError("--shell must name the guest shell in Taiji.");
        launch.sessionEligible = false;
        tab.shell = text;
      } else if (flag === "--default-working-directory") {
        launch.sessionEligible = false;
        defaultDirectory = text;
        if (!explicitDirectory) {
          tab.cwd = text;
        }
      } else if (flag === "--initial-title") {
        launch.sessionEligible = false;
        tab.initialTitle = text;
      } else if (flag === "--dynamic-title-mode") {
        launch.sessionEligible = false;
        const name = lowerAscii(text);
        const mode = name === "before" ? "prepend" : name === "after" ? "append" :
          name === "none" ? "ignore" : name;
        if (!entry || !validate(entry, mode))
          optionError(`${flag} expects before, after, replace or none.`);
        tab.titleMode = mode;
      } else if (flag === "--color-text" || flag === "--color-bg") {
        launch.sessionEligible = false;
        if (parseColor(text) < 0) optionError(`Unable to parse color: ${text}`);
        if (flag === "--color-text") tab.foreground = text;
        else tab.background = text;
      } else if (flag === "--font" && text) {
        const words = text.split(" ");
        const last = words[words.length - 1];
        const size = Math.round((Number(last) * 4) / 3);
        if (words.length > 1 && size >= 8 && size <= 72) {
          overrides["font_size"] = String(size);
          overrides["terminal_font"] = text.slice(0, text.length - last.length - 1);
        } else {
          overrides["terminal_font"] = text;
        }
      } else if (flag === "--zoom") {
        const level = Number(text);
        if (!text || !(level >= -7 && level <= 7 && level === Math.floor(level)))
          optionError("--zoom expects an integer from -7 to 7.");
        launch.zoom = level;
      } else if (flag === "--working-directory") {
        explicitDirectory = true;
        launch.sessionEligible = false;
        tab.cwd = text;
      } else if (flag === "--title" || flag === "-T") {
        launch.sessionEligible = false;
        tab.title = text;
      } else if (flag === "--command" || flag === "-e") {
        launch.sessionEligible = false;
        // The Taiji launcher explicitly clears a saved command for guest shells.
        if (!trim(text) && !(arg === "--command=" && env("TAIJI_ROOT"))) {
          optionError("Text was empty (or contained only whitespace)");
        }
        tab.command = text;
        tab.direct = true;
      } else if (flag === "--geometry") {
        requestedGeometry = text;
      } else if (entry && validate(entry, text)) {
        overrides[setting] = text;
      } else {
        optionError(`Invalid value for ${flag}.`);
      }
    } else {
      optionError(`Unknown option ${flag}. See --help for supported options.`);
    }
  }
  if (!launch.display && defaultDisplay) launch.display = defaultDisplay;
  if (launch.dropdown && !launch.role) launch.role = "terminal-dropdown";
  const base = Number(value("font_size"));
  let size = base;
  for (let step = 0; step < Math.abs(launch.zoom); step++) {
    size = launch.zoom > 0 ? size * 1.2 : size / 1.2;
  }
  launch.zoom = Math.max(8, Math.min(72, Math.round(size))) - base;
  geometry(launch, value("default_geometry"), base + launch.zoom);
  if (requestedGeometry) geometry(launch, requestedGeometry, base + launch.zoom);
  return launch;
}
