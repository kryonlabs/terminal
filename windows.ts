import { native } from "ziran";
import { env } from "ziran/process/command";
import { openPort, sendMessage, touchPort } from "ziran/terminal/terminal";
import type { WindowPort } from "ziran/terminal/terminal";
import type { Launch, LaunchTab } from "./settings";

/** Everything about a running tab that its session does not hold. */
export interface MovedTab {
  launch: LaunchTab;
  title: string;
  manualTitle: string;
  titleDirectory: string;
  readOnly: boolean;
  hold: boolean;
  status: number;
  // The place where the pointer dropped it, on the desktop.
  drop?: { x: number; y: number };
}

/** What one Terminal window asks of another. */
export interface WindowRequest {
  tabs?: LaunchTab[];
  active?: number;
  toggle?: boolean;
  startupId?: string;
  moved?: MovedTab;
}

export const control = native("window.control") as (action: string) => boolean;
export const position = native("window.position") as () => { x: number; y: number } | undefined;

let ports: WindowPort[] = [];

// Windows of different formats must not meet. Raise the number with every
// change to a request or a moved tab.
export function windowGroup(kind: string, display = ""): string {
  let name = display || env("DISPLAY") || "";
  const screen = name.indexOf(".", name.lastIndexOf(":") + 1);
  if (screen >= 0) name = name.slice(0, screen);
  return `kryon/terminal/1\n${name}\n${kind}`;
}

/** Let later launches reach this window. */
export function joinWindows(kinds: string[]): WindowPort[] {
  for (let index = 0; index < kinds.length; index++) {
    const port = openPort(windowGroup(kinds[index]));
    if (port) ports.push(port);
  }
  return ports;
}

export function markUsed(): void {
  for (let index = 0; index < ports.length; index++) touchPort(ports[index]);
}

function absolute(path: string): string {
  const base = env(env("TAIJI_ROOT") ? "TAIJI_DIRECTORY" : "PWD") || "/";
  if (!path || path.charAt(0) === "/") return path;
  return (base === "/" ? "" : base) + "/" + path;
}

/** Hand this launch to an open window. False when it needs its own window. */
export function answered(launch: Launch, parametersOnce: boolean): boolean {
  if (!launch.server || launch.preferences || launch.receive) return false;
  if (!launch.dropdown && !launch.reuse) return false;
  const request: WindowRequest = {
    startupId: launch.startupId || env("DESKTOP_STARTUP_ID") || ""
  };
  if (launch.dropdown && (!launch.reuse || parametersOnce)) {
    request.toggle = true;
  } else {
    request.tabs = launch.tabs;
    request.active = launch.activeTab;
    for (let index = 0; index < launch.tabs.length; index++) {
      launch.tabs[index].cwd = absolute(launch.tabs[index].cwd);
    }
  }
  const kind = launch.dropdown ? "dropdown" : "window";
  return sendMessage(windowGroup(kind, launch.display), JSON.stringify(request));
}
