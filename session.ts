import { readSession, writeSession } from "ziran/terminal/terminal";
import { decode, defaultTab, encode } from "./settings";
import type { LaunchTab } from "./settings";

export interface SavedTab extends LaunchTab {
  offset: number;
}

let restoredSession: string | null = null;

export function loadTabs(): { tabs: SavedTab[]; active: number } {
  const defaults = defaultTab("");
  const session = readSession();
  const lines = (session ?? "").split("\n");
  const tabs: SavedTab[] = [];
  let active = 0;
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (line.slice(0, 7) === "active=") {
      const value = Number(line.slice(7));
      if (Math.floor(value) === value) {
        active = value;
      }
      continue;
    }
    const fields = line.split("\t");
    if (fields.length !== 7 || fields[0] !== "tab" || tabs.length === 64) {
      continue;
    }
    const offset = Number(fields[6]);
    tabs.push({
      cwd: decode(fields[1]) || defaults.cwd,
      shell: decode(fields[2]) || defaults.shell,
      title: fields[4] === "1" ? decode(fields[3]) : "",
      command: decode(fields[5]),
      hold: false,
      offset:
        offset > 0 && Math.floor(offset) === offset ? Math.min(2147483647, offset) : 0
    });
  }
  restoredSession = tabs.length ? session : null;
  return { tabs, active: Math.max(0, Math.min(tabs.length - 1, active)) };
}

export function forgetRestoredTabs(): void {
  // A different window may have saved a new set of tabs since launch.
  if (restoredSession !== null && readSession() === restoredSession) {
    saveTabs([], 0);
  }
}

export function saveTabs(tabs: SavedTab[], active: number): boolean {
  let text = `active=${active}\n`;
  for (let index = 0; index < tabs.length; index++) {
    const { cwd, shell, title, command, offset } = tabs[index];
    text += `tab\t${encode(cwd)}\t${encode(shell)}\t${encode(title)}\t${title ? 1 : 0}\t${encode(command)}\t${offset}\n`;
  }
  return writeSession(text);
}
