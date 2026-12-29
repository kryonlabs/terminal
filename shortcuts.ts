import type { KeyEvent } from "ziran";

export interface Shortcut {
  key: string;
  action: string;
  label: string;
  initial: string;
}

function shortcut(action: string, name: string, initial = "", alternate = ""): Shortcut {
  return {
    key: "shortcut_" + action.split("-").join("_") + alternate,
    action,
    label: `Shortcut for ${name}`,
    initial
  };
}

export const shortcuts: Shortcut[] = [
  shortcut("new", "New Tab", "Ctrl+Shift+T"),
  shortcut("window", "New Window", "Ctrl+Shift+N"),
  shortcut("folder", "Open File Manager Here"),
  shortcut("undo", "Undo Close Tab", "Ctrl+Shift+D"),
  shortcut("detach", "Detach Tab"),
  shortcut("close", "Close Tab", "Ctrl+Shift+W"),
  shortcut("close-others", "Close Other Tabs"),
  shortcut("quit", "Close Window", "Ctrl+Shift+Q"),
  shortcut("copy", "Copy", "Ctrl+Shift+C"),
  shortcut("copy", "Copy (alternate)", "Ctrl+Insert", "_alt"),
  shortcut("copy-html", "Copy as HTML"),
  shortcut("paste", "Paste", "Ctrl+Shift+V"),
  shortcut("paste", "Paste (alternate)", "Ctrl+Shift+Insert", "_alt"),
  shortcut("paste", "Paste (Shift+Insert)", "Shift+Insert", "_insert"),
  shortcut("primary", "Paste Primary Selection"),
  shortcut("select-all", "Select All", "Ctrl+Shift+A"),
  shortcut("copy-input", "Copy Input to All Tabs"),
  shortcut("preferences", "Preferences"),
  shortcut("find", "Find", "Ctrl+Shift+F"),
  shortcut("next-match", "Find Next", "Ctrl+Shift+G"),
  shortcut("previous-match", "Find Previous", "Ctrl+Shift+B"),
  shortcut("toolbar", "Toggle Toolbar"),
  shortcut("menubar", "Toggle Menubar", "Ctrl+Shift+M"),
  shortcut("borders", "Toggle Window Borders"),
  shortcut("fullscreen", "Toggle Fullscreen", "F11"),
  shortcut("zoom-in", "Zoom In", "Ctrl++"),
  shortcut("zoom-out", "Zoom Out", "Ctrl+-"),
  shortcut("zoom-reset", "Normal Size", "Ctrl+0"),
  shortcut("read-only", "Toggle Read-Only"),
  shortcut("save-contents", "Save Contents"),
  shortcut("rename", "Set Title", "Ctrl+Shift+S"),
  shortcut("title-color", "Set Title Color"),
  shortcut("set-encoding", "Set Encoding"),
  shortcut("reset", "Reset"),
  shortcut("reset-clear", "Reset and Clear"),
  shortcut("relaunch", "Relaunch Command"),
  shortcut("signal", "Send Signal"),
  shortcut("left", "Move Tab Left", "Ctrl+Shift+PageUp"),
  shortcut("right", "Move Tab Right", "Ctrl+Shift+PageDown"),
  shortcut("last", "Last Active Tab"),
  shortcut("next-tab", "Next Tab", "Ctrl+Tab"),
  shortcut("previous-tab", "Previous Tab", "Ctrl+Shift+Tab"),
  shortcut("next-tab", "Next Tab (alternate)", "Ctrl+PageDown", "_alt"),
  shortcut("previous-tab", "Previous Tab (alternate)", "Ctrl+PageUp", "_alt"),
  shortcut("open-menu", "Open File Menu", "F10"),
  shortcut("contents", "Help Contents", "F1"),
  shortcut("about", "About Terminal")
];

for (let position = 1; position <= 9; position++) {
  shortcuts.push(shortcut(`tab-${position}`, `Go to Tab ${position}`, `Alt+${position}`));
}

// Use the same spelling for captured events, configuration and menu labels.
// Plus usually requires Shift, and some layouts deliver '=' for the same key.
export function stroke(event: KeyEvent): string {
  let name = event.key;
  if (name === "=" || name === "+") name = "+";
  if (name === " ") name = "Space";
  if (name.length === 1) {
    const code = name.charCodeAt(0);
    if (code >= 97 && code <= 122) name = String.fromCharCode(code - 32);
  }
  return (
    (event.ctrlKey ? "Ctrl+" : "") +
    (event.altKey ? "Alt+" : "") +
    (event.shiftKey && name !== "+" ? "Shift+" : "") +
    name
  );
}

export function validStroke(text: string): boolean {
  if (text === "") return true;
  let key = text;
  if (key.slice(0, 5) === "Ctrl+") key = key.slice(5);
  if (key.slice(0, 4) === "Alt+") key = key.slice(4);
  if (key.slice(0, 6) === "Shift+") key = key.slice(6);
  if (key.charAt(0) === "F" && key.length > 1) {
    const number = Number(key.slice(1));
    return number >= 1 && number <= 24 && "F" + number === key;
  }
  if (key === text) return false;
  if (text === "Shift+Home" || text === "Shift+End" || text === "Shift+ArrowUp" ||
      text === "Shift+ArrowDown" || text === "Shift+PageUp" || text === "Shift+PageDown")
    return false;
  if (text.length === 5 && text.slice(0, 4) === "Alt+" && "FEVTAH".indexOf(key) >= 0)
    return false;
  if (key.length === 1) {
    if (text.slice(0, 6) === "Shift+") return false;
    return "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+-.,/;[]".indexOf(key) >= 0;
  }
  return ["Insert", "Delete", "Backspace", "Home", "End", "PageUp", "PageDown", "Tab",
          "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Enter"].indexOf(key) >= 0;
}

let assigned: Record<string, Shortcut> = {};
let labels: Record<string, string> = {};

export function bindShortcuts(value: (key: string) => string): void {
  assigned = {};
  labels = {};
  for (let i = 0; i < shortcuts.length; i++) {
    const item = shortcuts[i];
    const text = value(item.key);
    if (!text || assigned[text]) continue;
    assigned[text] = item;
    if (!labels[item.action]) labels[item.action] = text;
  }
}

export function binding(text: string): Shortcut | undefined {
  return assigned[text];
}

export function shortcutLabel(action: string, label: string): string {
  const text = labels[action];
  return text ? `${label}    ${text}` : label;
}
