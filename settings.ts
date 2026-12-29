import { shortcuts, validStroke } from "./shortcuts";
import { information, optionError } from "./options";
import { knownEncoding, localeEncoding } from "./encodings";
import { trim } from "ziran/text/ascii";
import type { Profile } from "ziran/terminal/terminal";
import { parseColor, measure, capabilities, readConfig, writeConfig } from "ziran/terminal/terminal";
import { argv, env } from "ziran/process/command";
import { systemMonospaceFont } from "ziran/theme/system";

export interface Setting {
  key: string;
  label: string;
  initial: string;
  hint?: string;
  action?: string;
  // The only texts that a setting takes.
  choices?: string[];
  // The limits of a number, which is whole unless it is a scale.
  min?: number;
  max?: number;
}

function flag(key: string, label: string, on = false): Setting {
  return { key, label, initial: on ? "true" : "false" };
}

function choice(key: string, label: string, initial: string, choices: string[]): Setting {
  const last = choices.length - 1;
  const hint = `Enter ${choices.slice(0, last).join(", ")} or ${choices[last]}`;
  return { key, label, initial, choices, hint };
}

function range(
  key: string, label: string, initial: string, min: number, max: number, hint = ""
): Setting {
  return { key, label, initial, min, max, hint: hint || `Enter a number from ${min} to ${max}` };
}

const eraseKeys = ["auto", "control-h", "ascii-delete", "escape-sequence"];

export const settings: Setting[] = [
  { key: "shell", label: "Shell", initial: env("SHELL") || "/bin/sh" },
  { key: "working_directory", label: "Working directory", initial: "" },
  flag("restore_session", "Restore previous tabs on startup"),
  { key: "encoding", label: "Default character encoding", initial: localeEncoding() },
  flag("login_shell", "Run shell as a login shell"),
  { key: "command", label: "Startup command", initial: "" },
  flag("confirm_job", "Confirm closing a running job", true),
  flag("show_relaunch", "Offer to relaunch a finished command", true),
  flag("audible_bell", "Audible bell"),
  flag("visual_bell", "Show visual bell"),
  flag("urgent_bell", "Ask for attention on a bell"),
  {
    key: "tab_activity_color",
    label: "Tab activity color",
    initial: "#aa0000"
  },
  range("tab_activity_timeout", "Tab activity time (s)", "2", 0, 30, "0 (off) to 30"),
  flag("scroll_on_output", "Scroll on output"),
  flag("scroll_on_keystroke", "Scroll on keystroke", true),
  choice("scrollbar", "Scrollbar position", "right", ["left", "right", "hidden"]),
  range("scrollback", "Scrollback", "5000", 0, 100000, "Number of lines to retain, up to 100000"),
  flag("unlimited_scrollback", "Unlimited scrollback"),
  flag("rewrap", "Rewrap lines when the width changes", true),
  {
    key: "terminal_font",
    label: "Terminal font",
    initial: "monospace",
    hint: "Font family or absolute font file path"
  },
  range("font_size", "Font size", "16", 8, 72, "8–72 pixels"),
  flag("use_system_font", "Use the desktop's monospace font"),
  range("cell_width_scale", "Character width", "1", 1, 2, "1 to 2 times the width of the font"),
  range("cell_height_scale", "Line height", "1", 1, 2, "1 to 2 times the height of the font"),
  flag("allow_bold", "Allow bold text", true),
  { key: "color_preset", label: "Load a color preset", initial: "" },
  { key: "terminal_foreground", label: "Foreground color", initial: "#ffffff" },
  { key: "terminal_background", label: "Background color", initial: "#000000" },
  flag("use_theme_colors", "Use the desktop theme's text and background colors"),
  flag("vary_background", "Vary the background color of each tab"),
  { key: "palette", label: "ANSI palette", initial: "", hint: "16 comma-separated #RRGGBB colors or empty for defaults" },
  { key: "bold_color", label: "Bold text color", initial: "", hint: "#RRGGBB or empty for the text's own color" },
  flag("bold_is_bright", "Show bold text in bright colors", true),
  { key: "terminal_cursor", label: "Cursor color", initial: "#ffffff" },
  { key: "cursor_foreground", label: "Text color under the cursor", initial: "", hint: "#RRGGBB or empty for the background color" },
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
    key: "background_image",
    label: "Background image",
    initial: "",
    hint: "Enter an image path or leave blank to clear it"
  },
  choice("background_image_style", "Background image style", "filled",
         ["filled", "tiled", "centered", "scaled", "stretched"]),
  range("background_opacity", "Background opacity", "100", 0, 100,
        "0–100 percent. Below 100 the image shows through, or else the desktop"),
  choice("cursor_style", "Cursor style", "block", ["block", "underline", "bar"]),
  flag("cursor_blink", "Blink cursor", true),
  choice("text_blink", "Blinking text", "always", ["always", "never", "focused", "unfocused"]),
  {
    key: "initial_title",
    label: "Initial title",
    initial: "Terminal",
    hint: "%d, %D, %w or %#"
  },
  choice("dynamic_title_mode", "Dynamic title mode", "append",
         ["replace", "prepend", "append", "ignore"]),
  choice("backspace_binding", "Backspace key", "auto", eraseKeys),
  choice("delete_binding", "Delete key", "auto", eraseKeys),
  choice("ambiguous_width_wide", "Ambiguous character width", "narrow", ["narrow", "wide"]),
  { key: "word_characters", label: "Marks that belong to words", initial: "-,./?%&#:_=+@~", hint: "For a double-click, in addition to letters and digits" },
  flag("auto_hide_mouse", "Auto-hide mouse"),
  flag("wheel_zoom", "Zoom with Ctrl+Shift+mouse wheel", true),
  flag("confirm_close", "Confirm closing multiple tabs", true),
  flag("warn_paste", "Warn before multiline paste", true),
  choice("right_click_action", "Right-click action", "menu",
         ["menu", "clipboard", "selection", "copy"]),
  flag("detect_urls", "Find links in plain text", true),
  flag("hyperlinks", "Allow links that programs mark", true),
  flag("middle_click_opens_uri", "Open links with middle click"),
  flag("copy_on_select", "Copy on select"),
  range("find_opacity", "Find dialog opacity (%)", "100", 10, 100),
  flag("cycle_tabs", "Cycle tabs", true),
  flag("show_menubar", "Show menubar in new windows", true),
  flag("show_toolbar", "Show toolbar in new windows"),
  flag("show_borders", "Show window borders", true),
  { key: "default_geometry", label: "Default window size", initial: "80x24", hint: "Columns x rows, for example 80x24" },
  flag("inherit_geometry", "Open new windows in the size of the current one"),
  flag("maximize_default", "Maximize new windows"),
  choice("tab_position", "Tab position", "top", ["top", "bottom", "left", "right"]),
  flag("always_show_tabs", "Always show tabs"),
  flag("slim_tabs", "Slim tabs"),
  flag("tab_close_buttons", "Show tab close buttons", true),
  flag("middle_click_closes_tab", "Middle click closes tab", true),
  flag("new_tab_adjacent", "Open new tabs next to current tab"),
  range("dropdown_width", "Drop-down width (%)", "80", 10, 100),
  range("dropdown_height", "Drop-down height (%)", "50", 10, 100),
  range("dropdown_position", "Drop-down horizontal position (%)", "50", 0, 100, "0 (left) to 100 (right)"),
  range("dropdown_position_vertical", "Drop-down vertical position (%)", "0", 0, 100, "0 (top) to 100 (bottom)"),
  range("dropdown_opacity", "Drop-down opacity (%)", "100", 0, 100, "0–100, with a compositing window manager"),
  range("dropdown_animation_time", "Drop-down animation time (ms)", "0", 0, 500, "0 (none) to 500"),
  flag("dropdown_keep_open", "Keep drop-down open without focus"),
  flag("dropdown_toggle_focus", "Focus an open drop-down instead of hiding it"),
  flag("dropdown_move_to_active", "Open drop-down on the monitor in use", true),
  flag("dropdown_parameters_once", "Never add tabs to an open drop-down"),
  flag("dropdown_keep_above", "Keep drop-down above other windows", true),
  flag("dropdown_always_show_tabs", "Always show tabs in drop-down", true),
  flag("dropdown_show_borders", "Show drop-down window borders"),
  flag("dropdown_status_icon", "Show a status icon for the drop-down", true),
  flag("disable_menu_mnemonics", "Disable menu access keys"),
  flag("disable_menu_shortcut", "Disable F10 menu shortcut"),
  flag("disable_help_shortcut", "Disable F1 help shortcut")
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
  // The random background of this tab.
  varied?: string;
  // Follows the preference unless the menu changed it for this tab.
  scrollOnOutput?: boolean;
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

/** The color halfway between two. */
export function mixColors(first: string, second: string): string {
  const a = color(first);
  const b = color(second);
  let result = "#";
  for (let shift = 16; shift >= 0; shift -= 8) {
    const level = Math.floor((((a >> shift) & 255) + ((b >> shift) & 255)) / 2);
    result += (level < 16 ? "0" : "") + level.toString(16);
  }
  return result;
}

export function validate(entry: Setting, text: string): boolean {
  if (entry.action) return validStroke(text);
  if (entry.choices) return entry.choices.indexOf(text) >= 0;
  if (entry.max !== undefined) {
    const number = Number(text);
    const whole = Math.floor(number) === number;
    return text !== "" && number >= (entry.min ?? 0) && number <= entry.max &&
      (whole || entry.key === "font_size" || entry.key.slice(-6) === "_scale");
  }
  if (entry.initial.charAt(0) === "#") return color(text) >= 0;
  if (entry.initial === "true" || entry.initial === "false") {
    return text === "true" || text === "false";
  }
  if (entry.key === "encoding") return knownEncoding(text) !== "";
  if (entry.key === "bold_color" || entry.key === "cursor_foreground") {
    return !text || color(text) >= 0;
  }
  if (entry.key === "palette") {
    if (!text) return true;
    const colors = text.split(",");
    if (colors.length !== 16) return false;
    for (let i = 0; i < colors.length; i++) if (color(trim(colors[i])) < 0) return false;
    return true;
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
  // The rest is free text, which some settings need.
  return text !== "" || !entry.initial;
}

// The window's text and background colors in the desktop theme.
let themeText = "";
let themeBackground = "";

/** True when the terminals need the new colors. */
export function setThemeColors(text: string, background: string): boolean {
  const changed = text !== themeText || background !== themeBackground;
  themeText = text;
  themeBackground = background;
  return changed && value("use_theme_colors") === "true";
}

type Values = (key: string) => string;

let systemFont: { family: string; size: number } | undefined;
let systemFontRead = false;

function fontChoice(get: Values, zoom: number): { font: string; size: number } {
  let font = get("terminal_font");
  let size = Number(get("font_size"));
  if (get("use_system_font") === "true") {
    if (!systemFontRead) systemFont = systemMonospaceFont();
    systemFontRead = true;
    if (systemFont) {
      font = systemFont.family;
      if (systemFont.size) size = systemFont.size;
    }
  }
  return { font, size: Math.max(8, Math.min(72, size + zoom)) };
}

/** The zoom, in pixels of the font size, after one step of a fifth. */
export function nextZoom(zoom: number, larger: boolean): number {
  const size = fontChoice(value, zoom).size;
  const next = Math.round((larger ? size * 1.2 : size / 1.2) * 100) / 100;
  return Math.max(8, Math.min(72, next)) - fontChoice(value, 0).size;
}

/** The size of one character cell at a zoom level. */
export function cellSize(zoom: number): { width: number; height: number } | null {
  const { font, size } = fontChoice(value, zoom);
  return measure(font, size, Number(value("cell_width_scale")), Number(value("cell_height_scale")));
}

// Another hue at the same brightness, with a similar saturation.
function variedColor(from: number): string {
  const red = (from >> 16) / 255;
  const green = ((from >> 8) & 255) / 255;
  const blue = (from & 255) / 255;
  const high = Math.max(red, green, blue);
  const saturation = high ? (high - Math.min(red, green, blue)) / high : 0;
  const low = Math.max(0, Math.min(0.6, saturation - 0.2));
  const picked = low + Math.random() * 0.4;
  const hue = Math.random() * 6;
  let result = "#";
  for (let channel = 0; channel < 3; channel++) {
    // Distance from the channel's own hue: full within 1, none beyond 2.
    const around = Math.abs(((hue - channel * 2 + 9) % 6) - 3);
    const share = Math.max(0, Math.min(1, 2 - around));
    const level = Math.round(high * (1 - picked * (1 - share)) * 255);
    result += (level < 16 ? "0" : "") + level.toString(16);
  }
  return result;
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
  const { font, size } = fontChoice(get, zoom);
  const themed = get("use_theme_colors") === "true" && themeText !== "";
  let background = tab.background || (themed ? themeBackground : get("terminal_background"));
  if (get("vary_background") !== "true") {
    tab.varied = undefined;
  } else if (!tab.background) {
    tab.varied = tab.varied || variedColor(parseColor(background));
    background = tab.varied;
  }
  const bold = get("bold_color");
  const underCursor = get("cursor_foreground");
  const palette: number[] = [];
  if (get("palette")) {
    const colors = get("palette").split(",");
    for (let i = 0; i < colors.length; i++) palette.push(color(trim(colors[i])));
  }
  return {
    font,
    size,
    history: get("unlimited_scrollback") === "true" ? -1 : Number(get("scrollback")),
    foreground: parseColor(tab.foreground || (themed ? themeText : get("terminal_foreground"))),
    background: parseColor(background),
    cursor: color(get("terminal_cursor")),
    selectionForeground: color(get("terminal_selection_foreground")),
    selectionBackground: color(get("terminal_selection_background")),
    cursorShape: shape === "underline" ? 2 : shape === "bar" ? 3 : 1,
    palette,
    scrollbar: bar === "left" ? "left" : bar === "hidden" ? "hidden" : "right",
    scrollOnOutput: tab.scrollOnOutput ?? get("scroll_on_output") === "true",
    allowBold: get("allow_bold") === "true",
    boldIsBright: get("bold_is_bright") === "true",
    boldColor: bold ? color(bold) : undefined,
    cursorForeground: underCursor ? color(underCursor) : undefined,
    cellWidthScale: Number(get("cell_width_scale")),
    cellHeightScale: Number(get("cell_height_scale")),
    wordCharacters: get("word_characters"),
    rewrap: get("rewrap") === "true",
    hyperlinks: get("hyperlinks") === "true",
    detectUrls: get("detect_urls") === "true",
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

function geometry(launch: Launch, spec: string, zoom: number): void {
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
      const cell = cellSize(zoom);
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
        overrides["use_system_font"] = "false";
        const words = text.split(" ");
        const last = words[words.length - 1];
        const size = Math.round((Number(last) * 400) / 3) / 100;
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
  const steps = launch.zoom;
  launch.zoom = 0;
  for (let step = 0; step < Math.abs(steps); step++) launch.zoom = nextZoom(launch.zoom, steps > 0);
  geometry(launch, value("default_geometry"), launch.zoom);
  if (requestedGeometry) geometry(launch, requestedGeometry, launch.zoom);
  return launch;
}
