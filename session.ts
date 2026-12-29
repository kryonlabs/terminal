import { readSession, writeSession } from "ziran/terminal/terminal";
import { env } from "ziran/process/command";
import { color, decode, defaultTab, encode } from "./settings";
import type { LaunchTab } from "./settings";
import { knownEncoding } from "./encodings";

export interface SavedTab extends LaunchTab {
  offset: number;
}

// The host state directory may be shared by desktop sessions and several
// Taiji roots. Unprefixed records belong to the original desktop format.
const root = env("TAIJI_ROOT");
const prefix = root ? `taiji\t${encode(root)}\t` : "";
let restoredSession: string | null = null;

function belongsHere(line: string): boolean {
  return root ? line.slice(0, prefix.length) === prefix : line.slice(0, 6) !== "taiji\t";
}

export function loadTabs(): { tabs: SavedTab[]; active: number } {
  const defaults = defaultTab("");
  const session = readSession();
  const lines = (session ?? "").split("\n");
  const tabs: SavedTab[] = [];
  let active = 0;
  for (let index = 0; index < lines.length; index++) {
    if (!belongsHere(lines[index])) continue;
    const line = lines[index].slice(prefix.length);
    if (line.slice(0, 7) === "active=") {
      const value = Number(line.slice(7));
      if (Math.floor(value) === value) {
        active = value;
      }
      continue;
    }
    const fields = line.split("\t");
    if (fields.length < 7 || fields.length > 9 || fields[0] !== "tab" || tabs.length === 64) {
      continue;
    }
    const offset = Number(fields[6]);
    tabs.push({
      cwd: decode(fields[1]) || defaults.cwd,
      shell: root ? defaults.shell : decode(fields[2]) || defaults.shell,
      title: fields[4] === "1" ? decode(fields[3]) : "",
      titleColor: fields.length > 7 && color(fields[7]) >= 0 ? fields[7] : "",
      encoding: fields.length > 8 ? knownEncoding(fields[8]) : "",
      command: root ? "" : decode(fields[5]),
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
  const current = readSession();
  if (current === null) return false;
  const lines = current.split("\n");
  let text = "";
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (line && !belongsHere(line)) text += line + "\n";
  }
  text += `${prefix}active=${active}\n`;
  for (let index = 0; index < tabs.length; index++) {
    const { cwd, shell, title, titleColor, command, offset, encoding } = tabs[index];
    // The guest provider reports namespace paths. The shell always comes
    // from the current Taiji launcher, never from a stored host command.
    const location = `${encode(cwd)}\t${root ? "" : encode(shell)}`;
    const extra = encoding ? `\t${titleColor ?? ""}\t${encoding}` : titleColor ? `\t${titleColor}` : "";
    text += `${prefix}tab\t${location}\t${encode(title)}\t${title ? 1 : 0}\t`;
    text += `${root ? "" : encode(command)}\t${offset}${extra}\n`;
  }
  return writeSession(text);
}
