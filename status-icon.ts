import { hideTray, showTray, trayCapabilities, trayEvents } from "ziran/tray/tray";
import icon from "./status-icon.png";
import { value } from "./settings";

let shown = false;

/** Show or remove the drop-down's icon in the desktop's notification area. */
export function updateStatusIcon(): void {
  const wanted = value("dropdown_status_icon") === "true" && trayCapabilities().icon;
  if (wanted && !shown) {
    shown = showTray({
      id: "terminal-dropdown",
      title: "Drop-down Terminal",
      tooltip: "Toggle Drop-down Terminal",
      icon,
      menu: [
        { id: "preferences", label: "Preferences…" },
        { separator: true },
        { id: "quit", label: "Close Window" }
      ]
    }).ok;
  } else if (!wanted && shown) {
    hideTray();
    shown = false;
  }
}

/** The commands chosen on the icon since the last call. A click is "toggle". */
export function statusIconCommands(): string[] {
  const commands: string[] = [];
  if (!shown) return commands;
  const drained = trayEvents();
  if (!drained.ok) return commands;
  for (let index = 0; index < drained.events.length; index++) {
    const event = drained.events[index];
    commands.push(event.type === "menu" ? event.id : "toggle");
  }
  return commands;
}
