import { bounds, focus, monitorBounds, setWindowBounds, signal, viewport } from "ziran";
import type { KeyEvent, PointerEvent, WheelEvent } from "ziran";
import { trim } from "ziran/text/ascii";
import {
  fileCapabilities,
  readDrop,
  readPrimary,
  writePrimary,
  writeHtml,
  read as readClipboard,
  write as writeClipboard
} from "ziran/clipboard/clipboard";
import { env, finish } from "ziran/process/command";
import { desktopArtwork, desktopRequest } from "ziran/desktop/desktop";
import { TerminalView } from "ziran/terminal/view";
import {
  create as terminalCreate,
  capabilities as terminalCapabilities,
  loadBackdrop,
  setBackdrop,
  launch as terminalLaunch,
  reset as terminalReset,
  relaunch as terminalRelaunch,
  setEncoding as terminalSetEncoding,
  encodable as terminalEncodable,
  hasForegroundJob,
  sendSignal,
  close as terminalClose,
  profile as terminalProfile,
  directory as terminalDirectory,
  poll as terminalPoll,
  selection as terminalSelection,
  selectionHtml as terminalSelectionHtml,
  paste as terminalPaste,
  search as terminalSearch,
  pointer as terminalPointer,
  focus as terminalFocus,
  linkAt as terminalLinkAt,
  scroll as terminalScroll,
  scrollOffset as terminalScrollOffset,
  key as terminalKey,
  moveSession,
  openPort,
  closePort,
  receiveMessage,
  sendMessage,
  startProgram
} from "ziran/terminal/terminal";
import { Dialog, DialogActions, DialogBody } from "ziran/ui/dialog";
import { Popover } from "ziran/ui/popover";
import { Menu } from "ziran/mui/menu";
import { Checkbox } from "ziran/mui/checkbox";
import { systemTheme } from "ziran/mui/system";
import "ziran/mui/palette.css";
import "ziran/mui/foundation.css";
import "ziran/mui/typography.css";
import "ziran/mui/controls.css";
import "ziran/mui/surfaces.css";
import "ziran/mui/navigation.css";
import {
  cellSize,
  color,
  defaultTab,
  findSetting,
  lowerAscii,
  launchOptions,
  launchWords,
  mixColors,
  nextZoom,
  profile,
  save,
  setThemeColors,
  settings,
  shellQuote,
  validate,
  verticalTabs,
  value
} from "./settings";
import type { LaunchTab, Setting } from "./settings";
import { forgetRestoredTabs, loadTabs, saveTabs } from "./session";
import type { SavedTab } from "./session";
import { binding, bindShortcuts, shortcutLabel, stroke, validStroke } from "./shortcuts";
import { saveContents } from "./contents";
import { encodingGroups } from "./encodings";
import { optionError } from "./options";
import { presets } from "./presets";
import { statusIconCommands, updateStatusIcon } from "./status-icon";
import { answered, control, joinWindows, markUsed, position, windowGroup } from "./windows";
import type { MovedTab, WindowRequest } from "./windows";
import {
  contentHeight,
  dropDownArea,
  dropDownFrame,
  keepOpen,
  showDropDown,
  startDropDown,
  toggleDropDown,
  updateDropDown
} from "./dropdown";
import "./terminal.css";

interface Tab {
  id: number;
  title: string;
  manualTitle: string;
  titleDirectory: string;
  readOnly: boolean;
  hold: boolean;
  status: number;
  launch: LaunchTab;
  restoreOffset: number;
  // A visual bell rang while the tab was in the background.
  bell: boolean;
  // New output colors the label for some time and then leaves a weaker color.
  activity: "" | "new" | "old";
  activityEnd: number;
  // The command ended, and nobody answered the offer to run it again.
  offerRelaunch: boolean;
}

interface ClosedTab {
  launch: LaunchTab;
  position: number;
  active: boolean;
}

interface MenuItem {
  id: string;
  label: string;
  kind?: "separator" | "radio" | "checkbox";
  checked?: boolean;
  link?: boolean;
  disabled?: boolean;
  accessKey?: string;
}

const appearance = systemTheme();
const launch = launchOptions();
bindShortcuts(value);
const support = terminalCapabilities();
const available = support.pty && support.drawing;
const pool = terminalCreate();
const tabs = signal<Tab[]>([]);
const active = signal(0);
const menu = signal("");
const tabPosition = signal(value("tab_position"));
const slimTabs = signal(value("slim_tabs") === "true");
const toolbar = signal(launch.toolbar);
const menubar = signal(launch.menubar);
const borders = signal(launch.borders);
const context = signal(false);
const contextLink = signal("");
const tabContext = signal(false);
const linkHovered = signal(false);
const contextPosition = signal({ x: 0, y: 0 });
const dialog = signal("");
const filter = signal("");
let editingPreferences = false;
const input = signal("");
const message = signal("");
const query = signal("");
const bellUntil = signal(0);
let matchSession = 0;
const matchCase = signal(false);
const wholeWord = signal(false);
const useRegex = signal(false);
const wrapSearch = signal(true);
const notice = signal(available ? "" : support.reason);
const windowArtwork = launch.icon
  ? launch.icon.charAt(0) === "/"
    ? desktopArtwork({ op: "thumbnail", path: launch.icon, size: 128 })
    : desktopArtwork({ op: "themeIcon", name: launch.icon, size: 128 })
  : undefined;
if (windowArtwork && !windowArtwork.ok) notice.value = windowArtwork.message;
const revision = signal(0);
const zoom = signal(launch.zoom);
const mouseHidden = signal(false);
let time = 0;
let lastInput = 0;
let backdrop: ReturnType<typeof loadBackdrop> | null = null;
let pointerHeld = false;
let linkPressed = false;
let clickCount = 0;
let clickTime = -1000;
let clickX = 0;
let clickY = 0;
let clickSession = 0;
let dragTab = 0;
let tabClick = 0;
let tabClickTime = -1000;
let nextDirectoryCheck = 0;
let initialized = false;
let canDrop = false;
let pointerInside = false;
let closing = false;
let focused = false;
// Programs draw again after a new size, which is no activity.
let width = 0;
let height = 0;
let resizeEnd = 0;
// Menus underline their keys while Alt is held or the keyboard opened them.
const altHeld = signal(false);
const keyboardMenu = signal(false);
let menuBar = false;
// The desktop shows through the terminal's background.
const seeThrough = signal(false);
let ports: ReturnType<typeof joinWindows> = [];
// A new window that waits for this tab, or this window waiting for its tab.
let detaching: { id: number; group: string; until: number; moved: MovedTab } | null = null;
let arrival: ReturnType<typeof openPort> = null;
let arrivalEnd = 0;

const guest = !!env("TAIJI_ROOT");
let guestListener: ((folders: string[], active: number) => void) | null = null;
let guestRestore: LaunchTab[] = [];
let guestActive = 0;
let guestDirty = false;

// The hosted window owns persistence. Publish a complete, ordered snapshot
// after a frame so opening or restoring several tabs is a single change.
export function onGuestTabsChanged(listener: (folders: string[], active: number) => void): void {
  if (!guest) return;
  guestListener = listener;
  guestDirty = true;
}

export function restoreGuestTabs(folders: string[], active: number): void {
  if (!guest || initialized || !folders.length) return;
  if (folders.length > 64 || active < 0 || active >= folders.length || active !== Math.floor(active))
    throw new Error("Invalid guest tab selection.");
  const restored: LaunchTab[] = [];
  for (let index = 0; index < folders.length; index++) {
    if (folders[index].charAt(0) !== "/") throw new Error("Expected an absolute guest folder.");
    restored.push(defaultTab(folders[index]));
  }
  guestRestore = restored;
  guestActive = active;
}

function publishGuestTabs(): void {
  if (!guestListener || !guestDirty || !tabs.value.length) return;
  const folders: string[] = [];
  for (let index = 0; index < tabs.value.length; index++) {
    folders.push(tabs.value[index].titleDirectory);
  }
  guestDirty = false;
  guestListener(folders, tabIndex(active.value));
}

function launchWindow(args: string[]): string {
  const entry = launchWords()[0];
  // The image of a Taiji window belongs to the guest, whose shell opens it.
  const words = [guest ? "terminal" : "/proc/self/exe"];
  if (!guest && entry.slice(-3) === ".zx") words.push(entry);
  for (let i = 0; i < args.length; i++) words.push(args[i]);
  return startProgram(words, env(guest ? "TAIJI_DIRECTORY" : "PWD") || "/");
}

if (available && answered(launch, value("dropdown_parameters_once") === "true")) {
  for (let i = 0; i < launch.windows.length; i++) {
    const problem = launchWindow(launch.windows[i]);
    if (problem) optionError(problem);
  }
  finish({ status: 0, output: "" });
}

const area = launch.dropdown ? dropDownArea() : undefined;
if (area) {
  const animated = Number(value("dropdown_animation_time")) > 0 && !launch.fullscreen;
  launch.width = area.width;
  launch.height = animated ? 1 : area.height;
  if (animated) contentHeight.value = area.height;
}

let previousTab = 0;
let dialogTab = 0;
let pendingPaste = "";
const closedTabs: ClosedTab[] = [];

function activate(id: number): void {
  menu.value = "";
  context.value = false;
  if (active.value !== id) {
    previousTab = active.value;
    active.value = id;
    guestDirty = true;
  }
  clearActivity(id);
  bellUntil.value = 0;
  lastInput = time;
  focus("terminal-pane");
}

const idleTab = { bell: false, activity: "" as const, activityEnd: 0, offerRelaunch: false };

function clearActivity(id: number): void {
  const index = tabIndex(id);
  if (index < 0) return;
  tabs.value[index].bell = false;
  tabs.value[index].activity = "";
}

function openTab(tab: Tab, select: boolean): void {
  tabs.value.push(tab);
  terminalFocus(pool, tab.id, false);
  guestDirty = true;
  if (select) activate(tab.id);
}

function add(spec: LaunchTab, restoreOffset = 0, select = true): number {
  const config = profile(zoom.value, spec);
  const id = terminalLaunch(pool, spec.shell, spec.cwd, spec.command, config.history, {
    direct: !env("TAIJI_ROOT") && !!spec.direct,
    login: !env("TAIJI_ROOT") && value("login_shell") === "true",
    encoding: spec.encoding || value("encoding")
  });
  if (!id) {
    notice.value = "Could not start the terminal session.";
    return 0;
  }
  if (!terminalProfile(pool, id, config)) {
    terminalClose(pool, id);
    notice.value = "Could not load the configured terminal font.";
    return 0;
  }
  openTab({
    id,
    title: "",
    manualTitle: spec.title,
    titleDirectory: spec.cwd,
    readOnly: false,
    hold: spec.hold,
    status: -1,
    ...idleTab,
    launch: spec,
    restoreOffset
  }, select);
  return id;
}

function describeTab(tab: Tab): MovedTab {
  return {
    launch: { ...tab.launch, encoding: tabEncoding(tab) },
    title: tab.title,
    manualTitle: tab.manualTitle,
    titleDirectory: tab.titleDirectory,
    readOnly: tab.readOnly,
    hold: tab.hold,
    status: tab.status
  };
}

// Take over a running tab that another window handed to this one.
function adoptTab(id: number, moved: MovedTab): void {
  const spec = moved.launch;
  if (spec.encoding === value("encoding").toUpperCase()) spec.encoding = "";
  if (!terminalProfile(pool, id, profile(zoom.value, spec)))
    notice.value = "Could not load the configured terminal font.";
  const index = moved.drop ? dropIndex(moved.drop.x, moved.drop.y) : -1;
  openTab({
    id,
    title: moved.title,
    manualTitle: moved.manualTitle,
    titleDirectory: moved.titleDirectory,
    readOnly: moved.readOnly,
    hold: moved.hold,
    status: moved.status,
    ...idleTab,
    launch: spec,
    restoreOffset: 0
  }, true);
  if (index >= 0) reorder(tabs.value.length - 1, index);
}

// The tab position under a point of the desktop.
function dropIndex(x: number, y: number): number {
  const origin = position();
  if (!origin) return -1;
  const vertical = verticalTabs();
  const pointer = vertical ? y - origin.y : x - origin.x;
  for (let index = 0; index < tabs.value.length; index++) {
    const tab = bounds(`terminal-tab-${tabs.value[index].id}`);
    if (tab && pointer < (vertical ? tab.y + tab.height / 2 : tab.x + tab.width / 2)) return index;
  }
  return -1;
}

// A dropped tab belongs to the window under the pointer.
function acceptRequest(text: string): boolean {
  const moved = (JSON.parse(text) as WindowRequest).moved;
  if (!moved || !moved.drop) return true;
  const origin = position();
  const view = viewport();
  return !!origin && moved.drop.x >= origin.x && moved.drop.x < origin.x + view.width &&
    moved.drop.y >= origin.y && moved.drop.y < origin.y + view.height;
}

function answer(request: WindowRequest, session: number): void {
  if (request.toggle) {
    toggleDropDown(time);
  } else {
    const specs = request.tabs ?? [];
    let chosen = 0;
    for (let index = 0; index < specs.length; index++) {
      const id = add(specs[index], 0, false);
      if (id && (index === request.active || (request.active ?? -1) < 0)) chosen = id;
    }
    if (request.moved && session) adoptTab(session, request.moved);
    if (chosen) activate(chosen);
    if (launch.dropdown) showDropDown(time);
    else control("show");
  }
  if (request.startupId) control("started " + request.startupId);
}

function answerWindows(): boolean {
  let changed = false;
  for (let index = 0; index < ports.length; index++) {
    for (;;) {
      const message = receiveMessage(ports[index], pool, acceptRequest);
      if (!message) break;
      answer(JSON.parse(message.text) as WindowRequest, message.session);
      changed = true;
    }
  }
  return changed;
}

// Wait for the tab that this window was opened for.
function awaitTab(now: number): boolean {
  if (!arrival) return false;
  const message = receiveMessage(arrival, pool);
  if (!message) {
    if (now < arrivalEnd) return false;
    finish({ status: 1, output: "" });
  } else {
    const moved = (JSON.parse(message.text) as WindowRequest).moved;
    if (!moved || !message.session) finish({ status: 1, output: "" });
    else {
      if (moved.drop) setWindowBounds(moved.drop.x, moved.drop.y, launch.width, launch.height);
      moved.drop = undefined;
      adoptTab(message.session, moved);
    }
  }
  closePort(arrival);
  arrival = null;
  return true;
}

// The width beside the text: its margin and the scrollbar.
function sideWidth(): number {
  return value("scrollbar") === "hidden" ? 8 : 20;
}

function visibleRows(): number {
  const pane = bounds("terminal-pane");
  const cell = cellSize(zoom.value);
  return pane && cell ? Math.max(1, Math.floor((pane.height - 8) / cell.height)) : 1;
}

// The grid of a new window for this one, in the form of --geometry.
function gridSize(): string {
  const pane = bounds("terminal-pane");
  const cell = cellSize(zoom.value);
  if (launch.dropdown || !pane || !cell) return "";
  const columns = Math.floor((pane.width - sideWidth()) / cell.width);
  return columns > 0 ? `${columns}x${visibleRows()}` : "";
}

// A program asked for this many rows and columns.
function resizeWindow(columns: number, rows: number): void {
  const view = viewport();
  const pane = bounds("terminal-pane");
  const cell = cellSize(zoom.value);
  if (launch.dropdown || view.maximized || view.fullscreen || !pane || !cell) return;
  const across = view.width - pane.width + sideWidth() + columns * cell.width;
  const down = view.height - pane.height + 8 + rows * cell.height;
  control(`size ${Math.ceil(across)} ${Math.ceil(down)}`);
}

// Tell programs which tab has the keyboard.
let focusedTab = 0;
function updateFocus(): void {
  const id = focused && !dialog.value ? active.value : 0;
  if (id === focusedTab) return;
  if (tabIndex(focusedTab) >= 0) terminalFocus(pool, focusedTab, false);
  if (id) terminalFocus(pool, id, true);
  focusedTab = id;
}

/** Move a running tab to a new window, at a place on the desktop if given. */
function detachTab(id: number, drop?: { x: number; y: number }): void {
  const index = tabIndex(id);
  if (index < 0 || tabs.value.length < 2 || detaching) return;
  const name = `tab-${id}-${Math.floor(Math.random() * 1000000000)}-${Date.now()}`;
  const grid = gridSize();
  const args = ["--receive-tab=" + name];
  if (grid) args.push("--geometry=" + grid);
  if (!launch.server) args.push("--disable-server");
  const problem = launchWindow(args);
  if (problem) {
    notice.value = problem;
    return;
  }
  const moved = describeTab(tabs.value[index]);
  moved.drop = drop;
  detaching = { id, group: windowGroup(name), until: time + 10000, moved };
}

function finishDetach(now: number): boolean {
  if (!detaching) return false;
  const { id, group, until, moved } = detaching;
  if (tabIndex(id) < 0) {
    // The program ended first. An answer without a tab closes the new window.
    if (!sendMessage(group, "{}") && now < until) return false;
  } else if (moveSession(pool, id, group, JSON.stringify({ moved }))) {
    removeTab(tabIndex(id));
  } else if (now < until) {
    return false;
  } else {
    notice.value = "The new window did not open. The tab stays here.";
  }
  detaching = null;
  return true;
}

// The pointer left the window with a tab.
function dropTab(id: number, x: number, y: number): void {
  const origin = position();
  const index = tabIndex(id);
  if (!origin || index < 0 || detaching) return;
  const drop = { x: origin.x + x, y: origin.y + y };
  const moved = describeTab(tabs.value[index]);
  moved.drop = drop;
  if (launch.server && moveSession(pool, id, windowGroup("window"), JSON.stringify({ moved })))
    removeTab(index);
  else detachTab(id, drop);
}

function sessionEnabled(): boolean {
  return !guestListener && !guestRestore.length && launch.sessionEligible && value("restore_session") === "true";
}

function shutdown(): void {
  closing = true;
  if (guestListener) {
    for (let index = 0; index < tabs.value.length; index++) {
      refreshDirectory(tabs.value[index]);
    }
    publishGuestTabs();
  }
  if (sessionEnabled() && tabs.value.length) {
    const records: SavedTab[] = [];
    for (let index = 0; index < tabs.value.length; index++) {
      const tab = tabs.value[index];
      records.push({
        shell: tab.launch.shell,
        cwd: terminalDirectory(pool, tab.id) || tab.launch.cwd,
        command: tab.launch.command,
        title: tab.manualTitle,
        titleColor: tab.launch.titleColor,
        encoding: tab.launch.encoding,
        hold: false,
        offset: terminalScrollOffset(pool, tab.id)
      });
    }
    saveTabs(records, tabIndex(active.value));
  }
  for (let index = 0; index < tabs.value.length; index++) {
    const tab = tabs.value[index];
    terminalClose(pool, tab.id);
  }
  tabs.value = [];
}

function quit(): void {
  shutdown();
  finish({ status: 0, output: "" });
}

function requestClose(): boolean {
  const multiple = tabs.value.length > 1;
  if ((!multiple && runningJob(active.value)) || (multiple && value("confirm_close") === "true")) {
    // Keep open dialogs and their unsaved edits intact on a window manager request.
    if (!dialog.value) {
      menu.value = "";
      context.value = false;
      beginDialog(multiple ? "close-window" : "close-job");
    }
    return false;
  }
  shutdown();
  return true;
}

function closeCurrentOnly(): void {
  const target = dialogTab;
  closeDialog();
  closeTab(target);
}

function placeWindow(x: string, y: string): void {
  const monitor = monitorBounds();
  if (!monitor) return;
  const left = x.charAt(0) === "-" ? monitor.width - launch.width : 0;
  const top = y.charAt(0) === "-" ? monitor.height - launch.height : 0;
  setWindowBounds(
    monitor.x + left + Number(x),
    monitor.y + top + Number(y),
    launch.width,
    launch.height
  );
}

function showMouse(): void {
  if (mouseHidden.value) {
    mouseHidden.value = false;
  }
}

function tabIndex(id: number): number {
  for (let i = 0; i < tabs.value.length; i++) {
    if (tabs.value[i].id === id) {
      return i;
    }
  }
  return -1;
}

function runningJob(id: number): boolean {
  return !!id && value("confirm_job") === "true" && hasForegroundJob(pool, id);
}

function requestCloseTab(id: number): void {
  if (runningJob(id)) {
    beginDialog("close-job");
    dialogTab = id;
  } else {
    closeTab(id);
  }
}

function closeTab(id: number): void {
  const index = tabIndex(id);
  if (index < 0) {
    return;
  }
  const current = tabs.value[index];
  // Reopen a fresh shell. Never repeat the previous process or command.
  if (closedTabs.length >= 32) closedTabs.shift();
  closedTabs.push({
    position: index,
    active: active.value === id,
    launch: {
      cwd: terminalDirectory(pool, id) || current.launch.cwd,
      shell: current.launch.shell,
      command: "",
      title: current.manualTitle,
      titleColor: current.launch.titleColor,
      encoding: current.launch.encoding,
      hold: false
    }
  });
  terminalClose(pool, id);
  removeTab(index);
}

// Forget a tab whose session is closed or lives in another window.
function removeTab(index: number): void {
  const id = tabs.value[index].id;
  if (dialog.value && dialogTab === id) closeDialog();
  const remaining: Tab[] = [];
  for (let i = 0; i < tabs.value.length; i++) {
    if (i !== index) {
      remaining.push(tabs.value[i]);
    }
  }
  tabs.value = remaining;
  guestDirty = true;
  if (!remaining.length) {
    forgetRestoredTabs();
    quit();
  } else if (active.value === id) {
    activate(remaining[Math.min(index, remaining.length - 1)].id);
  } else if (remaining.length === 1 && dialog.value === "close-window") {
    closeDialog();
  }
}

function cycle(by: number): void {
  const list = tabs.value;
  if (list.length) {
    const index = tabIndex(active.value);
    if (
      value("cycle_tabs") === "false" &&
      (index + by < 0 || index + by >= list.length)
    )
      return;
    activate(list[(index + by + list.length) % list.length].id);
  }
}

function moveTab(event: PointerEvent): void {
  const list = tabs.value;
  const from = tabIndex(dragTab);
  if (!dragTab || from < 0) {
    return;
  }
  let to = from;
  const vertical = verticalTabs();
  const pointer = vertical ? event.clientY : event.clientX;
  for (let index = 0; index < list.length; index++) {
    const tab = bounds(`terminal-tab-${list[index].id}`);
    if (tab) {
      const center = vertical ? tab.y + tab.height / 2 : tab.x + tab.width / 2;
      if (
        (index < from && pointer < center) ||
        (index > from && pointer > center)
      ) {
        to = index;
        if (index < from) {
          break;
        }
      }
    }
  }
  if (from !== to) tabClick = 0;
  reorder(from, to);
}

function reorder(from: number, to: number): void {
  const list = tabs.value;
  if (from >= 0 && to >= 0 && to < list.length && from !== to) {
    const reordered: Tab[] = [];
    for (let index = 0; index < list.length; index++) {
      let source = index;
      if (index === to) {
        source = from;
      } else if (index >= from && index < to) {
        source++;
      } else if (index > to && index <= from) {
        source--;
      }
      reordered.push(list[source]);
    }
    tabs.value = reordered;
    guestDirty = true;
  }
}

function endTabDrag(event: PointerEvent): void {
  const id = dragTab;
  dragTab = 0;
  // A little beyond the edge, so that a wide reorder is no drop.
  const margin = 24;
  const view = viewport();
  if (id && (event.clientX < -margin || event.clientX >= view.width + margin ||
             event.clientY < -margin || event.clientY >= view.height + margin))
    dropTab(id, event.clientX, event.clientY);
}

function cancelTabDrag(): void {
  dragTab = 0;
}

function titlePattern(tab: Tab): string {
  const hostedTitle = guestListener && launch.tabs.length ? launch.tabs[0].title : "";
  return tab.manualTitle || tab.launch.initialTitle || hostedTitle || value("initial_title");
}

function expandTitle(tab: Tab, pattern: string): string {
  if (pattern.indexOf("%") < 0) return pattern;
  let result = "";
  for (let index = 0; index < pattern.length; index++) {
    const character = pattern.charAt(index);
    if (character !== "%") {
      result += character;
      continue;
    }
    const token = pattern.charAt(index + 1);
    if (token === "#") result += String(tab.id);
    else if (token === "w") result += tab.title || "Untitled";
    else if (token === "D") result += tab.titleDirectory;
    else if (token === "d") {
      const path = tab.titleDirectory;
      result += path === "/" ? path : path.slice(path.lastIndexOf("/") + 1);
    } else {
      result += "%";
      continue;
    }
    index++;
  }
  return result;
}

function title(tab: Tab): string {
  const base = expandTitle(tab, titlePattern(tab));
  const mode = tab.launch.titleMode || value("dynamic_title_mode");
  if (!tab.title || mode === "ignore" || tab.manualTitle) {
    return base;
  }
  if (mode === "prepend") {
    return `${tab.title} - ${base}`;
  }
  if (mode === "append") {
    return `${base} - ${tab.title}`;
  }
  return tab.title;
}

function windowTitle(): string {
  if (launch.preferences) return "Terminal Preferences";
  const index = tabIndex(active.value);
  return index < 0
    ? "Terminal"
    : title(tabs.value[index]) + (tabs.value[index].readOnly ? " [Read-Only]" : "");
}

function readOnly(): boolean {
  const index = tabIndex(active.value);
  return index >= 0 && tabs.value[index].readOnly;
}

function refreshDirectory(tab: Tab): boolean {
  const path = terminalDirectory(pool, tab.id);
  if (!path || path === tab.titleDirectory) return false;
  tab.titleDirectory = path;
  guestDirty = true;
  return true;
}

// Show the background image, or else the desktop. Without a compositing window
// manager the background stays opaque.
function updateBackdrop(): void {
  const opacity = Number(value("background_opacity"));
  const style = value("background_image_style") as "filled";
  seeThrough.value = !backdrop && opacity < 100 && control("transparentAvailable");
  if (seeThrough.value) setBackdrop(pool, null, opacity, "transparent");
  else setBackdrop(pool, backdrop, backdrop ? opacity : 100, style);
}

function useThemeColors(): void {
  const theme = appearance.result.value;
  if (theme.state === "ready" &&
      setThemeColors(theme.theme.colors.text, theme.theme.colors.window))
    setZoom(zoom.value);
}

function tabColor(tab: Tab): string {
  const own = tab.launch.titleColor ?? "";
  if (!tab.activity) return own;
  const marked = value("tab_activity_color");
  if (tab.activity === "new") return marked;
  const theme = appearance.result.value;
  return mixColors(marked, own || (theme.state === "ready" ? theme.theme.colors.text : "#808080"));
}

// Mark output in every tab that the user is not looking at.
function trackActivity(tab: Tab, now: number, output: boolean): boolean {
  if (tab.activity === "new" && now >= tab.activityEnd) {
    tab.activity = "old";
    return true;
  }
  const seconds = Number(value("tab_activity_timeout"));
  if (!output || !seconds || now < resizeEnd || (focused && tab.id === active.value)) return false;
  const changed = tab.activity !== "new";
  tab.activity = "new";
  tab.activityEnd = now + seconds * 1000;
  return changed;
}

function ringBell(tab: Tab, now: number): boolean {
  if (value("audible_bell") === "true") control("bell");
  if (value("urgent_bell") === "true") control("urgent");
  if (value("visual_bell") !== "true") return false;
  if (tab.id === active.value) bellUntil.value = now + 180;
  else tab.bell = true;
  return true;
}

function frame(now: number): boolean {
  const appearanceChanged = appearance.frame(now);
  if (appearanceChanged || !initialized) useThemeColors();
  time = now;
  if (closing) {
    return false;
  }
  if (!initialized) {
    initialized = true;
    if (launch.preferences) {
      beginDialog("preferences");
      return true;
    }
    if (!available) {
      return appearanceChanged;
    }
    canDrop = fileCapabilities().drop;
    for (let i = 0; i < launch.windows.length; i++) {
      const problem = launchWindow(launch.windows[i]);
      if (problem) notice.value = problem;
    }
    if (launch.server) ports = joinWindows(launch.dropdown ? ["window", "dropdown"] : ["window"]);
    if (launch.dropdown) {
      updateStatusIcon();
      startDropDown(now, launch.fullscreen);
    } else if (launch.offsetX && launch.offsetY && !launch.fullscreen && !launch.maximize) {
      placeWindow(launch.offsetX, launch.offsetY);
    }
    const backgroundPath = value("background_image");
    if (backgroundPath) {
      backdrop = loadBackdrop(backgroundPath);
      if (backdrop === null) {
        notice.value = "Could not load the background image.";
      }
    }
    updateBackdrop();
    let activeId = 0;
    if (launch.receive) {
      arrival = openPort(windowGroup(launch.receive));
      arrivalEnd = now + 10000;
      if (!arrival) finish({ status: 1, output: "" });
      return true;
    }
    if (guestRestore.length) {
      for (let index = 0; index < guestRestore.length; index++) {
        const id = add(guestRestore[index]);
        if (index === guestActive) activeId = id;
      }
    } else if (sessionEnabled()) {
      const restored = loadTabs();
      for (let index = 0; index < restored.tabs.length; index++) {
        const spec = restored.tabs[index];
        const id = add(spec, spec.offset);
        if (index === restored.active) {
          activeId = id;
        }
      }
    }
    if (!tabs.value.length && !guestRestore.length) {
      for (let index = 0; index < launch.tabs.length; index++) {
        const id = add(launch.tabs[index]);
        if (index === launch.activeTab) activeId = id;
      }
    }
    if (tabs.value.length) {
      activate(activeId || active.value);
      publishGuestTabs();
    }
    return true;
  }
  let changed = (canDrop && handleDrop()) || appearanceChanged;
  const view = viewport();
  if (view.focused && !focused) {
    markUsed();
    clearActivity(active.value);
    changed = true;
  }
  focused = view.focused;
  updateFocus();
  if (view.width !== width || view.height !== height) {
    width = view.width;
    height = view.height;
    resizeEnd = now + 1500;
  }
  if (answerWindows() || awaitTab(now) || finishDetach(now)) changed = true;
  if (launch.dropdown) {
    const commands = statusIconCommands();
    for (let index = 0; index < commands.length; index++) {
      if (commands[index] === "toggle") {
        toggleDropDown(now);
      } else {
        showDropDown(now);
        command(commands[index]);
      }
      changed = true;
    }
    if (dropDownFrame(now, !!dialog.value || !!menu.value || context.value)) changed = true;
  }
  if (bellUntil.value && now >= bellUntil.value) {
    bellUntil.value = 0;
    changed = true;
  }
  const checkDirectory = now >= nextDirectoryCheck;
  if (checkDirectory) {
    nextDirectoryCheck = now + (guest ? 100 : 500);
    // A compositing manager can start or end at any time.
    if (!backdrop && value("background_opacity") !== "100" &&
        seeThrough.value !== control("transparentAvailable")) {
      updateBackdrop();
      changed = true;
    }
  }
  for (let index = 0; index < tabs.value.length; index++) {
    const tab = tabs.value[index];
    const state = terminalPoll(pool, tab.id);
    if (!state) {
      continue;
    }
    if (checkDirectory) {
      const pattern = titlePattern(tab);
      if (guest || pattern.indexOf("%d") >= 0 || pattern.indexOf("%D") >= 0) {
        if (refreshDirectory(tab)) changed = true;
      }
    }
    if (tab.restoreOffset) {
      terminalScroll(pool, tab.id, tab.restoreOffset, false);
      tab.restoreOffset = 0;
    }
    if (state.resize && tab.id === active.value) {
      resizeWindow(state.resize.columns, state.resize.rows);
    }
    if (state.bell && ringBell(tab, now)) changed = true;
    if (trackActivity(tab, now, state.activity)) changed = true;
    if (state.clipboard !== null) {
      writeClipboard(state.clipboard);
    }
    if (state.status >= 0 && !tab.hold) {
      closeTab(tab.id);
      changed = true;
    } else if (tab.title !== state.title || tab.status !== state.status) {
      tab.offerRelaunch = state.status >= 0 && value("show_relaunch") === "true";
      tab.title = state.title;
      tab.status = state.status;
      changed = true;
    }
  }
  publishGuestTabs();
  return changed;
}

function publishSelection(text: string): void {
  if (text && !writePrimary(text)) {
    notice.value = "Could not share the primary selection.";
  }
}

function copy(html = false): void {
  const id = active.value;
  if (!id) return;
  // Xfce offers the HTML source to text editors as well as rich paste targets.
  const text = html ? terminalSelectionHtml(pool, id) : terminalSelection(pool, id);
  if (!text) return;
  const ok = html ? writeHtml(text, text) : writeClipboard(text);
  if (!ok) notice.value = "Could not copy the selected text.";
}

function openLink(link: string): void {
  if (!link) {
    return;
  }
  const result = desktopRequest({ op: "open", uri: link });
  if (!result.ok) {
    notice.value = result.message;
  }
}

function tabEncoding(tab: Tab): string {
  return (tab.launch.encoding || value("encoding")).toUpperCase();
}

// Refuse a whole text rather than send part of it or a substitute character.
let refusedText = false;
function canSend(id: number, text: string): boolean {
  if (terminalEncodable(pool, id, text)) return true;
  refusedText = true;
  notice.value =
    `${tabEncoding(tabs.value[tabIndex(id)])} cannot represent this text. Nothing was sent.`;
  return false;
}

// An empty name follows the default character encoding again.
function selectEncoding(name: string): void {
  const preference = dialog.value === "encoding";
  const index = tabIndex(dialogTab);
  if (preference) {
    if (!save("encoding", name)) {
      message.value = "Could not write the Terminal configuration.";
      return;
    }
    revision.value++;
  } else if (index >= 0) {
    tabs.value[index].launch.encoding = name;
  }
  for (let i = 0; i < tabs.value.length; i++) {
    const tab = tabs.value[i];
    if ((preference ? !tab.launch.encoding : i === index) &&
        !terminalSetEncoding(pool, tab.id, tabEncoding(tab))) {
      notice.value = "Could not change the character encoding.";
    }
  }
  closeDialog();
}

function matchesEncoding(group: string, name: string): boolean {
  return lowerAscii(`${group} ${name}`).indexOf(lowerAscii(trim(input.value))) >= 0;
}

function currentEncoding(name: string): boolean {
  if (dialog.value === "encoding") return value("encoding").toUpperCase() === name;
  const index = tabIndex(dialogTab);
  return index >= 0 && (tabs.value[index].launch.encoding ?? "") === name;
}

function firstEncoding(): void {
  for (let group = 0; group < encodingGroups.length; group++) {
    const { label, names } = encodingGroups[group];
    for (let index = 0; index < names.length; index++) {
      if (matchesEncoding(label, names[index])) {
        selectEncoding(names[index]);
        return;
      }
    }
  }
  message.value = "No matching character encoding.";
}

function paste(usePrimary: boolean): void {
  if (active.value && !readOnly()) {
    const text = usePrimary ? readPrimary() : readClipboard();
    if (usePrimary && text === null) notice.value = "No primary text selection is available.";
    if (text) {
      if (
        value("warn_paste") === "true" &&
        (text.indexOf("\n") >= 0 || text.indexOf("\r") >= 0)
      ) {
        pendingPaste = text;
        beginDialog("confirm-paste");
        return;
      }
      if (canSend(active.value, text)) terminalPaste(pool, active.value, text);
      lastInput = time;
    }
  }
}

function setZoom(next: number): void {
  zoom.value = next;
  for (let index = 0; index < tabs.value.length; index++) {
    const tab = tabs.value[index];
    terminalProfile(pool, tab.id, profile(next, tab.launch));
  }
}

function matchesPreference(entry: Setting): boolean {
  return lowerAscii(entry.label).indexOf(lowerAscii(trim(filter.value))) >= 0;
}

function editPreference(entry: Setting): void {
  editingPreferences = true;
  beginDialog(entry.key);
  if (entry.initial === "true" || entry.initial === "false") {
    input.value = input.value === "true" ? "false" : "true";
    applySetting();
  }
}

function preferenceText(entry: Setting): string {
  const text = value(entry.key);
  if (entry.initial === "true" || entry.initial === "false")
    return text === "true" ? "On" : "Off";
  if (entry.key === "color_preset") return "Choose…";
  return text || "None";
}

function captureShortcut(event: KeyEvent, entry: Setting): boolean {
  const name = event.key;
  if (name === "Escape") return false;
  message.value = "";
  if (!mods(event) && name === "Enter") applySetting();
  else if (!mods(event) && name === "Backspace") input.value = "";
  else if (!mods(event) && name === "Delete") input.value = entry.initial;
  else if (name !== "Control" && name !== "Shift" && name !== "Alt") {
    const text = stroke(event);
    if (validStroke(text)) input.value = text;
    else message.value = "Choose an unreserved shortcut with Ctrl, Alt or a function key.";
  }
  return true;
}

function showShortcuts(): void {
  filter.value = "Shortcut for";
  beginDialog("preferences");
}

function beginDialog(id: string): void {
  const setting = findSetting(id);
  input.value =
    id === "find" ? query.value :
    setting && id !== "encoding" && !offered(setting).length ? value(setting.key) : "";
  if (id === "title-color" && active.value)
    input.value = tabs.value[tabIndex(active.value)].launch.titleColor ?? "";
  if (id === "rename" && active.value)
    input.value = tabs.value[tabIndex(active.value)].manualTitle;
  message.value = "";
  dialogTab = id === "preferences" || setting ? 0 : active.value;
  dialog.value = id;
  if (id === "contents") {
    focus("terminal-help-shortcuts");
    return;
  }
  if (id === "preferences") {
    focus("terminal-filter");
    return;
  }
  focus(
    id === "about" ||
      id === "confirm-paste" ||
      id === "close-others" ||
      id === "close-window" || id === "close-job"
      ? "terminal-dialog-close"
      : "terminal-dialog-input"
  );
}

function closeDialog(): void {
  if (editingPreferences) {
    editingPreferences = false;
    beginDialog("preferences");
    return;
  }
  if (launch.preferences) {
    quit();
    return;
  }
  filter.value = "";
  pendingPaste = "";
  dialogTab = 0;
  dialog.value = "";
  focus("terminal-pane");
}

function toggleSearch(key: string): boolean {
  if (key === "Alt+C") matchCase.value = !matchCase.value;
  else if (key === "Alt+W") wholeWord.value = !wholeWord.value;
  else if (key === "Alt+R") useRegex.value = !useRegex.value;
  else if (key === "Alt+A") wrapSearch.value = !wrapSearch.value;
  else return false;
  matchSession = 0;
  message.value = "";
  focus("terminal-dialog-input");
  return true;
}

function search(direction: number, text: string): void {
  const id = active.value;
  if (!id || !text) return;
  const restart = matchSession !== id || query.value !== text;
  query.value = text;
  const result = terminalSearch(pool, id, text, direction, {
    restart,
    matchCase: matchCase.value,
    wholeWord: wholeWord.value,
    regex: useRegex.value,
    wrap: wrapSearch.value
  });
  if (result === 1) {
    publishSelection(terminalSelection(pool, id));
    matchSession = id;
    message.value = "";
  } else {
    if (restart) matchSession = 0;
    if (!dialog.value) beginDialog("find");
    message.value = result === -1 ? "Invalid regular expression." :
      result === -2 ? "Search exceeded its resource limit." : "No matching text.";
  }
  if (dialog.value === "find") focus("terminal-dialog-input");
}

// Send literal text even in bracketed paste mode. The VT accepts up to
// 1024 UTF-16 units. A short final chunk could be a key name such as F1,
// so send its characters individually and always keep surrogate pairs intact.
function sendLiteral(id: number, text: string): boolean {
  for (let start = 0; start < text.length;) {
    let end = Math.min(start + 1024, text.length);
    if (end - start <= 16) end = start + 1;
    const last = text.charCodeAt(end - 1);
    if (last >= 0xd800 && last <= 0xdbff) end += end === start + 1 ? 1 : -1;
    if (!terminalKey(pool, id, text.slice(start, end), 0, 0)) return false;
    start = end;
  }
  lastInput = time;
  return true;
}

function handleDrop(): boolean {
  const drop = readDrop();
  if (!drop.ok) {
    if (drop.error === "empty") return false;
    notice.value = drop.message;
    return true;
  }
  if (!active.value || readOnly() || dialog.value || menu.value || context.value)
    return false;
  const pane = bounds("terminal-pane");
  if (
    !pane ||
    drop.x < pane.x ||
    drop.y < pane.y ||
    drop.x >= pane.x + pane.width ||
    drop.y >= pane.y + pane.height
  )
    return false;
  let text = "";
  for (let index = 0; index < drop.paths.length; index++) {
    let path = drop.paths[index];
    if (!env("TAIJI_ROOT")) {
      // Namespace display paths escape backslashes and unprintable bytes.
      // Never inject a control byte into the shell's line editor.
      const chunks = path.split("\\\\");
      for (let i = 0; i < chunks.length; i++) {
        if (chunks[i].indexOf("\\x") >= 0) {
          notice.value =
            "Cannot insert a file name containing control or invalid bytes.";
          return true;
        }
      }
      path = chunks.join("\\");
    }
    text += shellQuote(path) + " ";
  }
  if (!canSend(active.value, text)) return true;
  notice.value = sendLiteral(active.value, text) ? "" : "File path input interrupted.";
  return true;
}

function copyInput(text: string): void {
  if (!text) return;
  if (text.indexOf("\n") >= 0 || text.indexOf("\r") >= 0) {
    message.value = "Enter a single line without a line break.";
    return;
  }
  let count = 0;
  for (let index = 0; index < tabs.value.length; index++) {
    const tab = tabs.value[index];
    if (tab.readOnly || tab.status >= 0 || terminalEncodable(pool, tab.id, text)) continue;
    message.value = `The ${tabEncoding(tab)} tab "${title(tab)}" cannot represent this text. Nothing was sent.`;
    return;
  }
  for (let index = 0; index < tabs.value.length; index++) {
    const tab = tabs.value[index];
    if (tab.readOnly || tab.status >= 0) continue;
    if (!sendLiteral(tab.id, text)) {
      message.value = "Input interrupted. Some tabs may have received partial text.";
      return;
    }
    count++;
  }
  message.value =
    count === 0
      ? "No writable tabs."
      : count === 1
        ? "Sent to one writable tab."
        : `Sent to ${count} writable tabs.`;
  focus("terminal-dialog-input");
}

function applySetting(): void {
  const id = dialog.value;
  if (id === "encoding" || id === "set-encoding") {
    firstEncoding();
    return;
  }
  if (id === "signal") {
    const name = trim(input.value).toUpperCase();
    if (active.value !== dialogTab || readOnly() || !sendSignal(pool, dialogTab, name)) {
      message.value = "Could not send that signal to the foreground process group.";
    } else closeDialog();
    return;
  }
  if (id === "copy-input") {
    copyInput(input.value);
    return;
  }
  if (id === "save-contents") {
    message.value = saveContents(pool, dialogTab, input.value);
    if (!message.value) closeDialog();
    return;
  }
  if (id === "confirm-paste") {
    if (active.value === dialogTab && !readOnly() && pendingPaste) {
      if (canSend(active.value, pendingPaste)) terminalPaste(pool, active.value, pendingPaste);
      lastInput = time;
    }
    closeDialog();
    return;
  }
  if (id === "close-job") {
    closeCurrentOnly();
    return;
  }
  if (id === "close-window") {
    quit();
    return;
  }
  if (id === "close-others") {
    const keep = dialogTab;
    closeDialog();
    if (tabIndex(keep) >= 0) {
      for (let index = tabs.value.length - 1; index >= 0; index--) {
        const target = tabs.value[index].id;
        if (target !== keep) closeTab(target);
      }
    }
    return;
  }
  if (id === "title-color") {
    const text = trim(input.value);
    if (text && color(text) < 0) {
      message.value = "Use a color such as #168257 or leave the field empty.";
      return;
    }
    const index = tabIndex(dialogTab);
    if (index >= 0) tabs.value[index].launch.titleColor = text;
    closeDialog();
    return;
  }
  if (id === "rename") {
    const index = tabIndex(dialogTab);
    if (index >= 0) tabs.value[index].manualTitle = trim(input.value);
    closeDialog();
    return;
  }
  if (id === "find") {
    if (input.value) search(-1, input.value);
    else closeDialog();
    return;
  }
  if (id === "about") {
    closeDialog();
    return;
  }
  const entry = findSetting(id);
  if (!entry) {
    return;
  }
  const text = trim(input.value);
  if (!validate(entry, text)) {
    message.value = entry.hint ?? "Enter a valid value.";
    return;
  }
  if (entry.action) {
    const conflict = binding(text);
    if (conflict && conflict.key !== id) {
      message.value = `${conflict.label} already uses ${text}.`;
    } else if (!save(id, text)) {
      message.value = "Could not write the Terminal configuration.";
    } else {
      bindShortcuts(value);
      revision.value++;
      closeDialog();
    }
    return;
  }
  if (id === "color_preset") {
    applyPreset(text);
    return;
  }
  if (id.slice(0, 11) === "background_") {
    let next = backdrop;
    if (id === "background_image") {
      next = text ? loadBackdrop(text) : null;
      if (text && next === null) {
        message.value = "Could not load the background image.";
        return;
      }
    }
    if (!save(id, text)) {
      message.value = "Could not write the Terminal configuration.";
      return;
    }
    backdrop = next;
    updateBackdrop();
    closeDialog();
    return;
  }
  for (let index = 0; index < tabs.value.length; index++) {
    const tab = tabs.value[index];
    if (!terminalProfile(pool, tab.id, profile(zoom.value, tab.launch, id, text))) {
      setZoom(zoom.value);
      message.value = "Could not load that font.";
      return;
    }
  }
  if (!save(id, text)) {
    setZoom(zoom.value);
    message.value = "Could not write the Terminal configuration.";
    return;
  }
  if (id === "tab_position") tabPosition.value = text;
  if (id === "slim_tabs") slimTabs.value = text === "true";
  if (id === "dropdown_keep_open") keepOpen.value = text === "true";
  if (launch.dropdown && id.slice(0, 9) === "dropdown_") {
    updateDropDown();
    updateStatusIcon();
  }
  revision.value++;
  closeDialog();
}

function applyPreset(name: string): void {
  for (let index = 0; index < presets.length; index++) {
    const preset = presets[index];
    if (preset.name !== name) continue;
    const colors: Record<string, string> = {
      terminal_foreground: preset.foreground,
      terminal_background: preset.background,
      terminal_cursor: preset.cursor ?? preset.foreground,
      bold_color: preset.bold ?? "",
      tab_activity_color: preset.activity ?? "#aa0000",
      palette: preset.palette ?? "",
      use_theme_colors: "false"
    };
    let saved = true;
    for (const key in colors) saved = save(key, colors[key]) && saved;
    setZoom(zoom.value);
    if (saved) closeDialog();
    else message.value = "Could not write the Terminal configuration.";
    return;
  }
}

/** The texts that a preference offers in a list. */
function offered(entry: Setting | undefined): string[] {
  if (!entry) return [];
  if (entry.key === "color_preset") return presets.map((preset) => preset.name);
  return entry.choices ?? [];
}

function matchesChoice(choice: string): boolean {
  return lowerAscii(choice).indexOf(lowerAscii(trim(input.value))) >= 0;
}

function choose(choice: string): void {
  input.value = choice;
  applySetting();
}

function firstChoice(entry: Setting): void {
  const choices = offered(entry);
  const typed = lowerAscii(trim(input.value));
  let found = "";
  for (let index = choices.length - 1; index >= 0; index--) {
    if (matchesChoice(choices[index])) found = choices[index];
  }
  for (let index = 0; index < choices.length; index++) {
    if (lowerAscii(choices[index]) === typed) found = choices[index];
  }
  if (!typed) closeDialog();
  else if (found) choose(found);
  else message.value = "No matching choice.";
}

const newTab: MenuItem = { id: "new", label: "New Tab", accessKey: "T" };
const close: MenuItem = { id: "close", label: "Close Tab", accessKey: "b" };
const copyHtmlItem: MenuItem = { id: "copy-html", label: "Copy as HTML", accessKey: "H" };
const copyItem: MenuItem = { id: "copy", label: "Copy", accessKey: "C" };
const pasteItem: MenuItem = { id: "paste", label: "Paste", accessKey: "P" };
const selectAll: MenuItem = { id: "select-all", label: "Select All", accessKey: "A" };
const find: MenuItem = { id: "find", label: "Find", accessKey: "F" };
const preferences: MenuItem = { id: "preferences", label: "Preferences…", accessKey: "e" };
const separator: MenuItem = { id: "separator", label: "", kind: "separator" };

function profileItems(): MenuItem[] {
  const items: MenuItem[] = [
    { id: "read-only", label: "Toggle Read-Only", accessKey: "y" },
    { id: "scroll-on-output", label: "Toggle Scroll on Output", accessKey: "o" },
    { id: "save-contents", label: "Save Contents…", accessKey: "v" },
    { id: "rename", label: "Set Title…", accessKey: "S" },
    { id: "title-color", label: "Set Title Color…", accessKey: "l" },
    { id: "set-encoding", label: "Set Encoding…", accessKey: "E" },
    { id: "reset", label: "Reset", accessKey: "R" },
    { id: "reset-clear", label: "Reset and Clear", accessKey: "C" },
    { id: "relaunch", label: "Relaunch Command", accessKey: "a" },
    { id: "signal", label: "Send Signal…", accessKey: "g" },
    separator
  ];
  for (let index = 0; index < settings.length; index++) {
    const entry = settings[index];
    if (entry.action || entry.key === "scroll_on_output") continue;
    items.push({ id: entry.key, label: `${entry.label}…` });
  }
  return items;
}

const groups: { id: string; label: string; accessKey: string; items: MenuItem[] }[] = [
  {
    id: "file",
    label: "File",
    accessKey: "F",
    items: [
      newTab,
      { id: "window", label: "New Window", accessKey: "N" },
      { id: "folder", label: "Open File Manager Here", accessKey: "O" },
      { id: "undo", label: "Undo Close Tab", accessKey: "U" },
      { id: "detach", label: "Detach Tab", accessKey: "D" },
      close,
      separator,
      { id: "quit", label: "Close Window", accessKey: "W" }
    ]
  },
  {
    id: "edit",
    label: "Edit",
    accessKey: "E",
    items: [
      copyItem,
      copyHtmlItem,
      pasteItem,
      selectAll,
      { id: "copy-input", label: "Copy Input to All Tabs…", accessKey: "I" },
      { id: "primary", label: "Paste Primary Selection", accessKey: "S" },
      separator,
      find,
      { id: "next-match", label: "Find Next", accessKey: "x" },
      { id: "previous-match", label: "Find Previous", accessKey: "v" },
      separator,
      preferences
    ]
  },
  {
    id: "view",
    label: "View",
    accessKey: "V",
    items: [
      { id: "toolbar", label: "Toggle Toolbar", accessKey: "T" },
      { id: "menubar", label: "Toggle Menubar", accessKey: "M" },
      { id: "borders", label: "Toggle Window Borders", accessKey: "B" },
      { id: "fullscreen", label: "Toggle Fullscreen", accessKey: "F" },
      separator,
      { id: "zoom-in", label: "Zoom In", accessKey: "I" },
      { id: "zoom-out", label: "Zoom Out", accessKey: "O" },
      { id: "zoom-reset", label: "Normal Size", accessKey: "N" }
    ]
  },
  {
    id: "terminal",
    label: "Terminal",
    accessKey: "T",
    items: profileItems()
  },
  {
    id: "tabs",
    label: "Tabs",
    accessKey: "a",
    items: [
      newTab,
      close,
      separator,
      { id: "close-others", label: "Close Other Tabs…", accessKey: "O" },
      { id: "left", label: "Move Tab Left", accessKey: "L" },
      { id: "right", label: "Move Tab Right", accessKey: "R" },
      { id: "last", label: "Last Active Tab", accessKey: "A" },
      { id: "next-tab", label: "Next Tab", accessKey: "N" },
      { id: "previous-tab", label: "Previous Tab", accessKey: "P" }
    ]
  },
  {
    id: "help",
    label: "Help",
    accessKey: "H",
    items: [
      { id: "contents", label: "Contents", accessKey: "C" },
      separator,
      { id: "about", label: "About Terminal", accessKey: "A" }
    ]
  }
];

if (!available) {
  for (let group = 0; group < groups.length; group++) {
    for (let index = 0; index < groups[group].items.length; index++) {
      const item = groups[group].items[index];
      item.disabled = item.id !== "quit" && item.id !== "about" && item.id !== "contents";
    }
  }
}

function menuItems(id: string, items: MenuItem[]): MenuItem[] {
  const actions: MenuItem[] = [];
  const index = tabIndex(active.value);
  const tab = index < 0 ? undefined : tabs.value[index];
  const checks: Record<string, boolean> = {
    fullscreen: viewport().fullscreen,
    borders: borders.value,
    menubar: menubar.value,
    toolbar: toolbar.value,
    "read-only": readOnly(),
    "scroll-on-output": !!tab && scrollsOnOutput(tab)
  };
  for (let i = 0; i < items.length; i++) {
    const item = { ...items[i] };
    if (item.id !== "contents" || value("disable_help_shortcut") !== "true" ||
        value("shortcut_contents") !== "F1") item.label = shortcutLabel(item.id, item.label);
    if (value("disable_menu_mnemonics") === "true") item.accessKey = undefined;
    if (checks[item.id] !== undefined) {
      item.kind = "checkbox";
      item.checked = checks[item.id];
    }
    if (item.id === "relaunch") item.disabled = !tab || readOnly() || tab.status < 0;
    if (item.id === "signal") item.disabled = !tab || readOnly() || tab.status >= 0;
    if (item.id === "detach" && tabs.value.length < 2) item.disabled = true;
    if (item.id === "fullscreen" && !canFullscreen()) item.disabled = true;
    actions.push(item);
  }
  return id === "tabs" ? tabItems(actions) : actions;
}

function scrollsOnOutput(tab: Tab): boolean {
  return tab.launch.scrollOnOutput ?? value("scroll_on_output") === "true";
}

function tabItems(actions: MenuItem[]): MenuItem[] {
  if (!tabs.value.length) return actions;
  const items = actions.slice();
  items.push(separator);
  for (let index = 0; index < tabs.value.length; index++) {
    const tab = tabs.value[index];
    const name = title(tab);
    const label = name.length > 24 ? name.slice(0, 23) + "…" : name;
    items.push({
      id: `go-${tab.id}`,
      label: shortcutLabel(`tab-${index + 1}`, label),
      kind: "radio",
      checked: tab.id === active.value
    });
  }
  return items;
}

function canFullscreen(): boolean {
  return control("fullscreenAvailable");
}

function command(id: string): void {
  if (!available && id !== "quit" && id !== "about" && id !== "contents") {
    return;
  }
  menu.value = "";
  context.value = false;
  focus("terminal-pane");
  if (id.slice(0, 3) === "go-") {
    const target = Number(id.slice(3));
    if (tabIndex(target) >= 0) activate(target);
    return;
  }
  if (id === "reset" || id === "reset-clear") {
    if (!terminalReset(pool, active.value, id === "reset-clear")) notice.value = "Reset failed.";
    return;
  }
  if (id === "relaunch") {
    const index = tabIndex(active.value);
    if (index >= 0 && !readOnly() && tabs.value[index].status >= 0) {
      if (terminalRelaunch(pool, active.value)) {
        tabs.value[index].status = -1;
        tabs.value[index].offerRelaunch = false;
      } else notice.value = "Could not relaunch the command.";
    }
    return;
  }
  if (id === "read-only") {
    const index = tabIndex(active.value);
    if (index >= 0) tabs.value[index].readOnly = !readOnly();
    return;
  }
  if (id === "scroll-on-output") {
    const index = tabIndex(active.value);
    if (index >= 0) {
      const tab = tabs.value[index];
      tab.launch.scrollOnOutput = !scrollsOnOutput(tab);
      terminalProfile(pool, tab.id, profile(zoom.value, tab.launch));
    }
    return;
  }
  if (id === "window" || id === "folder") {
    const path = active.value ? terminalDirectory(pool, active.value) : "";
    if (!path) {
      notice.value = "Could not locate the current directory.";
      return;
    }
    if (id === "window") {
      const args = ["--working-directory", path];
      const grid = value("inherit_geometry") === "true" ? gridSize() : "";
      if (grid) args.push("--geometry=" + grid);
      const problem = launchWindow(args);
      if (problem) notice.value = problem;
      return;
    }
    if (guest) {
      const problem = startProgram(["explorer", path], path);
      if (problem) notice.value = problem;
      return;
    }
    const result = desktopRequest({ op: "open", path });
    if (!result.ok) notice.value = result.message;
    return;
  }
  if (id === "left" || id === "right") {
    const from = tabIndex(active.value);
    reorder(from, from + (id === "left" ? -1 : 1));
    return;
  }
  if (id === "last") {
    if (tabIndex(previousTab) >= 0) activate(previousTab);
    return;
  }
  if (id === "detach") {
    detachTab(active.value);
    return;
  }
  if (id === "undo") {
    const closed = closedTabs.pop();
    if (!closed) return;
    if (add(closed.launch, 0, closed.active)) {
      const last = tabs.value.length - 1;
      reorder(last, Math.min(last, closed.position));
    } else {
      closedTabs.push(closed);
    }
    return;
  }
  if (id === "toolbar") {
    toolbar.value = !toolbar.value;
    return;
  }
  if (id === "new") {
    const current = tabIndex(active.value);
    const cwd = current >= 0 ? terminalDirectory(pool, active.value) : "";
    if (add(defaultTab(cwd)) && current >= 0 && value("new_tab_adjacent") === "true")
      reorder(tabs.value.length - 1, current + 1);
    return;
  }
  if (id === "close") {
    requestCloseTab(active.value);
    return;
  }
  if (id === "menubar") {
    menubar.value = !menubar.value;
    return;
  }
  if (id === "borders") {
    if (control(borders.value ? "clientFrame" : "systemFrame")) borders.value = !borders.value;
    return;
  }
  if (id === "fullscreen") {
    if (canFullscreen()) control("toggleFullscreen");
    return;
  }
  if (id === "quit") {
    if (requestClose()) finish({ status: 0, output: "" });
    return;
  }
  if (id === "copy" || id === "copy-html") {
    copy(id === "copy-html");
    return;
  }
  if (id === "open-link") {
    openLink(contextLink.value);
    return;
  }
  if (id === "copy-link") {
    writeClipboard(contextLink.value);
    return;
  }
  if (id === "paste") {
    paste(false);
    return;
  }
  if (id === "primary") {
    paste(true);
    return;
  }
  if (id === "select-all") {
    if (active.value) {
      terminalPointer(pool, active.value, 0, 0, 3, 0, 0);
      publishSelection(terminalSelection(pool, active.value));
    }
    return;
  }
  if (id === "next-match") {
    search(1, query.value);
    return;
  }
  if (id === "previous-match") {
    search(-1, query.value);
    return;
  }
  if (id === "next-tab") {
    cycle(1);
    return;
  }
  if (id === "previous-tab") {
    cycle(-1);
    return;
  }
  if (id === "zoom-in") {
    setZoom(nextZoom(zoom.value, true));
    return;
  }
  if (id === "zoom-out") {
    setZoom(nextZoom(zoom.value, false));
    return;
  }
  if (id === "zoom-reset") {
    setZoom(0);
    return;
  }
  beginDialog(id);
}

function mods(event: KeyEvent | PointerEvent | WheelEvent): number {
  return (event.shiftKey ? 1 : 0) + (event.altKey ? 2 : 0) + (event.ctrlKey ? 4 : 0);
}

// F10 only selects the menu bar. Enter or an arrow then goes to the first item.
function openMenu(id: string, bar = false): boolean {
  menu.value = id;
  keyboardMenu.value = true;
  menuBar = bar;
  if (bar) {
    focus("terminal-menubar");
    return true;
  }
  for (let i = 0; i < groups.length; i++) {
    const group = groups[i];
    if (group.id === id && group.items.length) {
      focus(`terminal-menu-${id}-item-${group.items[0].id}`);
      break;
    }
  }
  return true;
}

function key(event: KeyEvent): boolean {
  if (dialog.value === "find") {
    const text = stroke(event);
    if (toggleSearch(text)) return true;
    const shortcut = binding(text);
    if (text === "Alt+P" || (shortcut && shortcut.action === "previous-match")) {
      search(-1, input.value);
      return true;
    }
    if (text === "Alt+N" || (shortcut && shortcut.action === "next-match")) {
      search(1, input.value);
      return true;
    }
  }
  if (dialog.value === "close-window" && event.altKey) {
    if (lowerAscii(event.key) === "a") {
      closeCurrentOnly();
      return true;
    }
    if (lowerAscii(event.key) === "w") {
      quit();
      return true;
    }
  }
  if (
    (dialog.value === "confirm-paste" ||
      dialog.value === "close-window" || dialog.value === "close-job" ||
      dialog.value === "close-others") &&
    event.ctrlKey &&
    event.key === "Enter"
  ) {
    applySetting();
    return true;
  }
  const name = lowerAscii(event.key);
  altHeld.value = name === "alt";
  if (menu.value && menuBar && (name === "enter" || name === "arrowdown")) {
    return openMenu(menu.value);
  }
  if (menu.value && (name === "arrowleft" || name === "arrowright")) {
    for (let index = 0; index < groups.length; index++) {
      if (groups[index].id !== menu.value) continue;
      const next = index + (name === "arrowleft" ? groups.length - 1 : 1);
      return openMenu(groups[next % groups.length].id, menuBar);
    }
  }
  if (context.value && !event.ctrlKey && value("disable_menu_mnemonics") !== "true") {
    const items = tabContext.value ? tabContextItems : contextItems;
    for (let index = 0; index < items.length; index++) {
      if (lowerAscii(items[index].accessKey ?? "") !== name) continue;
      command(items[index].id);
      return true;
    }
  }
  if (dialog.value || context.value || menu.value) return false;
  if (event.ctrlKey || event.altKey || event.shiftKey || event.key.length > 1) {
    const text = stroke(event);
    const shortcut = binding(text);
    if (shortcut) {
      const action = shortcut.action;
      if (action.slice(0, 4) === "tab-") {
        // Positions follow the visible order, even after a move or undo.
        const index = Number(action.slice(4)) - 1;
        if (index >= 0 && index < tabs.value.length) {
          activate(tabs.value[index].id);
          return true;
        }
      } else if (action === "open-menu") {
        if (text !== "F10" || value("disable_menu_shortcut") !== "true") return openMenu("file", true);
      } else if (action !== "contents" || text !== "F1" || value("disable_help_shortcut") !== "true") {
        command(action);
        return true;
      }
    }
  }
  if (!available) return false;
  if (event.altKey && !event.ctrlKey && !event.shiftKey) {
    if (value("disable_menu_mnemonics") !== "true") {
      for (let index = 0; index < groups.length; index++) {
        if (lowerAscii(groups[index].accessKey) === name) return openMenu(groups[index].id);
      }
    }
  }
  if (!active.value) {
    return false;
  }
  if (
    event.shiftKey &&
    !event.ctrlKey &&
    !event.altKey &&
    (name === "pageup" || name === "pagedown")
  ) {
    terminalScroll(pool, active.value, name === "pageup" ? 1 : -1, true);
    return true;
  }
  if (
    event.shiftKey &&
    !event.ctrlKey &&
    !event.altKey &&
    (name === "arrowup" || name === "arrowdown")
  ) {
    terminalScroll(pool, active.value, name === "arrowup" ? 1 : -1, false);
    return true;
  }
  if (
    event.shiftKey &&
    !event.ctrlKey &&
    !event.altKey &&
    (name === "home" || name === "end")
  ) {
    // The session scroll operation clamps the offset to retained history.
    terminalScroll(pool, active.value, name === "home" ? 1000000000 : -1000000000);
    return true;
  }
  if (readOnly()) return true;
  const choice =
    name === "backspace"
      ? value("backspace_binding")
      : name === "delete"
        ? value("delete_binding")
        : "auto";
  const offset =
    value("scroll_on_keystroke") === "false"
      ? terminalScrollOffset(pool, active.value)
      : 0;
  // Xfce sends ASCII control letters, including Ctrl+I/J/M and unbound
  // Ctrl+Shift shortcuts. A remaining Alt modifier adds the escape prefix.
  const code = name.length === 1 ? name.charCodeAt(0) : 0;
  const control = event.ctrlKey && code >= 97 && code <= 122;
  const changed = terminalKey(
    pool,
    active.value,
    control ? String.fromCharCode(code - 96) : event.key,
    control ? (event.altKey ? 2 : 0) : mods(event),
    choice === "control-h"
      ? 1
      : choice === "ascii-delete"
        ? 2
        : choice === "escape-sequence"
          ? 3
          : 0
  );
  if (!changed && !control && event.key.length <= 2) canSend(active.value, event.key);
  if (changed) {
    if (refusedText) {
      refusedText = false;
      notice.value = "";
    }
    if (offset) terminalScroll(pool, active.value, offset);
    lastInput = time;
    if (pointerInside && value("auto_hide_mouse") === "true") {
      mouseHidden.value = true;
    }
  }
  return changed;
}

function point(
  event: PointerEvent | WheelEvent,
  mode: number,
  button: number
): boolean {
  const pane = bounds("terminal-pane");
  return (
    !!pane &&
    !!active.value &&
    terminalPointer(
      pool,
      active.value,
      event.clientX - pane.x,
      event.clientY - pane.y,
      mode,
      button,
      readOnly() ? 1 : mods(event)
    )
  );
}

function linkAt(event: PointerEvent): string {
  const pane = bounds("terminal-pane");
  if (!pane || !active.value) {
    return "";
  }
  return (
    terminalLinkAt(
      pool,
      active.value,
      event.clientX - pane.x,
      event.clientY - pane.y
    ) ?? ""
  );
}

function pointerDown(event: PointerEvent): void {
  showMouse();
  focus("terminal-pane");
  const openWithMiddle = value("middle_click_opens_uri") === "true";
  if (openWithMiddle ? event.button === 1 : event.button === 0 && (event.ctrlKey || event.altKey)) {
    const link = linkAt(event);
    if (link) {
      linkPressed = true;
      pointerHeld = false;
      clickCount = 0;
      openLink(link);
      return;
    }
  }
  const reported = point(event, 0, event.button + 1);
  if (event.button === 0) {
    pointerHeld = !reported;
  } else if (event.button === 1 && !reported) {
    paste(true);
  }
}

function pointerMove(event: PointerEvent): boolean {
  pointerInside = true;
  const hidden = mouseHidden.value;
  const hovered = linkHovered.value;
  showMouse();
  if (linkPressed) {
    return hidden;
  }
  const reported = point(event, 1, 0);
  setLinkHover(!pointerHeld && !reported && linkAt(event) !== "");
  // TerminalView publishes pixel changes on the next frame. Only a changed
  // pointer style needs an immediate rebuild of the surrounding UI.
  return hidden || hovered !== linkHovered.value;
}

function setLinkHover(hovered: boolean): void {
  if (linkHovered.value !== hovered) {
    linkHovered.value = hovered;
  }
}

function pointerUp(event: PointerEvent): void {
  if (linkPressed) {
    linkPressed = false;
    return;
  }
  point(event, 2, event.button + 1);
  let selected = "";
  if (pointerHeld && event.button === 0) {
    selected = terminalSelection(pool, active.value);
    const nearby =
      Math.abs(event.clientX - clickX) < 5 && Math.abs(event.clientY - clickY) < 5;
    if (selected) {
      clickCount = 0;
    } else {
      clickCount =
        nearby && time - clickTime <= 350 && clickSession === active.value
          ? clickCount + 1
          : 1;
      clickTime = time;
      clickX = event.clientX;
      clickY = event.clientY;
      clickSession = active.value;
      if (clickCount === 2 || clickCount === 3) {
        point(event, clickCount + 4, 1);
        selected = terminalSelection(pool, active.value);
      }
    }
  }
  pointerHeld = false;
  if (selected) {
    publishSelection(selected);
    if (value("copy_on_select") === "true") writeClipboard(selected);
  }
}

function wheel(event: WheelEvent): boolean {
  showMouse();
  const delta = event.deltaY || event.deltaX;
  if (active.value && event.ctrlKey && event.shiftKey && delta && value("wheel_zoom") === "true") {
    command(delta < 0 ? "zoom-in" : "zoom-out");
    return true;
  }
  if (active.value && event.deltaY) {
    const up = event.deltaY < 0;
    if (readOnly() || !point(event, 5, up ? 4 : 5)) {
      const lines = Math.ceil(visibleRows() / 10);
      terminalScroll(pool, active.value, up ? lines : -lines, false);
    }
  }
  return true;
}

function openTabContext(event: PointerEvent, id: number): boolean {
  if (dialog.value) return false;
  activate(id);
  tabContext.value = true;
  contextPosition.value = { x: event.clientX, y: event.clientY };
  context.value = true;
  focus("terminal-context-rename");
  return true;
}

function openContext(event: PointerEvent): boolean {
  if (!active.value) return false;
  if (point(event, 0, 3)) {
    point(event, 2, 3);
    return true;
  }
  const action = event.shiftKey ? "menu" : value("right_click_action");
  if (action === "clipboard" || action === "selection") {
    paste(action === "selection");
  } else if (action === "copy" && terminalSelection(pool, active.value)) {
    copy();
    point(event, 4, 3);
  } else {
    tabContext.value = false;
    contextLink.value = linkAt(event);
    contextPosition.value = { x: event.clientX, y: event.clientY };
    context.value = true;
    focus("terminal-context-copy");
  }
  return true;
}

function settingTitle(entry: Setting | undefined): string {
  if (dialog.value === "contents") return "Terminal Help";
  if (dialog.value === "preferences") return "Terminal Preferences";
  if (dialog.value === "confirm-paste") return "Paste multiple lines?";
  if (dialog.value === "signal") return "Send Signal";
  if (dialog.value === "set-encoding") return "Set Encoding";
  if (dialog.value === "close-job") return "Close running job?";
  if (dialog.value === "close-window") return "Close all tabs?";
  if (dialog.value === "close-others") return "Close other tabs?";
  if (dialog.value === "copy-input") return "Copy Input to All Tabs";
  if (dialog.value === "save-contents") return "Save Contents";
  if (dialog.value === "title-color") return "Set Title Color";
  if (dialog.value === "rename") return "Set Title";
  return dialog.value === "find"
    ? "Find"
    : dialog.value === "about"
      ? "About Terminal"
      : entry
        ? entry.label
        : "Settings";
}

function terminalDialog() {
  const entry = findSetting(dialog.value);
  return (
    <Dialog
      id="terminal-dialog"
      open={() => dialog.value !== ""}
      label={() => settingTitle(entry)}
      width={() =>
        dialog.value === "preferences" || dialog.value === "contents" ||
        dialog.value === "encoding" || dialog.value === "set-encoding" ? 540 : 380
      }
      scrollable={true}
      onCancel={closeDialog}
    >
      <DialogBody>
        <h2 className="mui-h6">{settingTitle(entry)}</h2>
        {dialog.value === "preferences" ? (
          <div className="terminal-preferences">
            <input
              id="terminal-filter"
              aria-label="Filter preferences"
              placeholder="Filter preferences"
              value={filter.value}
              onInput={(text: string) => {
                filter.value = text;
              }}
              onKeyDown={(event: KeyEvent) => {
                if (event.key !== "Enter") return false;
                for (let index = 0; index < settings.length; index++) {
                  if (matchesPreference(settings[index])) {
                    editPreference(settings[index]);
                    break;
                  }
                }
                return true;
              }}
            />
            <div className="terminal-preference-list">
              {settings.map((item) => (
                <button
                  key={item.key}
                  when={matchesPreference(item)}
                  className="terminal-preference"
                  onClick={() => editPreference(item)}
                >
                  <span>{item.label}</span>
                  <span className="terminal-preference-value">
                    {preferenceText(item)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : dialog.value === "encoding" || dialog.value === "set-encoding" ? (
          <div className="terminal-preferences">
            <input
              id="terminal-dialog-input"
              aria-label="Filter encodings"
              placeholder="Filter by language or name"
              value={input.value}
              onInput={(text: string) => {
                input.value = text;
                message.value = "";
              }}
              onKeyDown={(event: KeyEvent) => {
                if (event.key !== "Enter") return false;
                firstEncoding();
                return true;
              }}
            />
            <p when={message.value !== ""} className="terminal-error" role="status">
              {message.value}
            </p>
            <div className="terminal-preference-list" role="radiogroup" aria-label="Character encodings">
              <button
                when={dialog.value === "set-encoding" && !trim(input.value)}
                role="radio"
                aria-checked={currentEncoding("")}
                className="terminal-preference"
                onClick={() => selectEncoding("")}
              >
                <span>Default ({value("encoding").toUpperCase()})</span>
                <span className="terminal-preference-value">{currentEncoding("") ? "✓" : ""}</span>
              </button>
              {encodingGroups.map((group) =>
                group.names.map((name) => (
                  <button
                    key={name}
                    when={matchesEncoding(group.label, name)}
                    role="radio"
                    aria-checked={currentEncoding(name)}
                    className="terminal-preference"
                    onClick={() => selectEncoding(name)}
                  >
                    <span>{name}</span>
                    <span className="terminal-preference-value">
                      {currentEncoding(name) ? "✓ " : ""}{group.label}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        ) : offered(entry).length ? (
          <div className="terminal-preferences">
            <input
              id="terminal-dialog-input"
              aria-label="Filter choices"
              placeholder="Filter"
              value={input.value}
              onInput={(text: string) => {
                input.value = text;
                message.value = "";
              }}
              onKeyDown={(event: KeyEvent) => {
                if (event.key !== "Enter" || !entry) return false;
                firstChoice(entry);
                return true;
              }}
            />
            <p when={message.value !== ""} className="terminal-error" role="status">
              {message.value}
            </p>
            <div className="terminal-preference-list" role="radiogroup" aria-label={settingTitle(entry)}>
              {offered(entry).map((choice) => (
                <button
                  key={choice}
                  when={matchesChoice(choice)}
                  role="radio"
                  aria-checked={value(dialog.value) === choice}
                  className="terminal-preference"
                  onClick={() => choose(choice)}
                >
                  <span>{choice}</span>
                  <span className="terminal-preference-value">
                    {value(dialog.value) === choice ? "✓" : ""}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : dialog.value === "contents" ? (
          <div className="terminal-help">
            <strong>Tabs and windows</strong>
            <p>Open tabs and windows from File. Drag tabs to reorder them, or out of the window to move them. Double-click a tab to rename it.</p>
            <strong>Copy and paste</strong>
            <p>Shift-drag to select text. Use Edit to copy or paste. Ctrl+Enter confirms a multiline paste.</p>
            <strong>History and search</strong>
            <p>Shift+Home and Shift+End jump to either end. Use Edit → Find to search or Terminal → Save Contents to export.</p>
          </div>
        ) : dialog.value === "about" ? (
          <p>Terminal Emulator for Ziran</p>
        ) : dialog.value === "confirm-paste" ? (
          <div>
            <p>Line breaks can run commands. Press Ctrl+Enter to paste.</p>
            <p>
              {pendingPaste.slice(0, 200)}
              {pendingPaste.length > 200 ? "…" : ""}
            </p>
          </div>
        ) : dialog.value === "close-job" ? (
          <p>Closing this tab will stop its foreground job. Press Ctrl+Enter to close it.</p>
        ) : dialog.value === "close-window" ? (
          <p>
            Closing this window will stop processes in all {tabs.value.length} tabs.
            Press Ctrl+Enter to close the window.
          </p>
        ) : dialog.value === "close-others" ? (
          <p>Processes in the other tabs will stop. Unsaved work may be lost.</p>
        ) : (
          <div className="mui-form-control">
            <label for="terminal-dialog-input">
              {dialog.value === "signal" ? "Foreground group signal (HUP, INT, QUIT, KILL, TERM, STOP or CONT)" : dialog.value === "copy-input"
                ? "Send to writable tabs without a newline"
                : dialog.value === "save-contents"
                  ? "New file path in the current namespace"
                  : dialog.value === "find"
                    ? "Find text"
                    : dialog.value === "rename"
                      ? "Title (leave empty for automatic)"
                      : dialog.value === "title-color"
                        ? "Color (#RRGGBB, empty for default)"
                        : entry
                          ? entry.label
                          : "Value"}
            </label>
            {entry && entry.action ? (
              <p>Press a shortcut, then Enter. Backspace clears it. Delete restores the default.</p>
            ) : null}
            <input
              id="terminal-dialog-input"
              value={input.value}
              placeholder={entry && entry.action ? "None" : entry ? (entry.hint ?? "") : ""}
              onInput={(text: string) => {
                input.value = text;
                message.value = "";
              }}
              onKeyDown={(event: KeyEvent) => {
                if (entry && entry.action) return captureShortcut(event, entry);
                if (event.key === "Enter") {
                  applySetting();
                  return true;
                }
                return false;
              }}
            />
            {dialog.value === "find" ? (
              <div className="terminal-find-options">
                <Checkbox id="find-case" label={() => "Match case (Alt+C)"}
                  checked={() => matchCase.value} onChange={() => toggleSearch("Alt+C")} />
                <Checkbox id="find-word" label={() => "Whole words (Alt+W)"}
                  checked={() => wholeWord.value} onChange={() => toggleSearch("Alt+W")} />
                <Checkbox id="find-regex" label={() => "Regular expression (Alt+R)"}
                  checked={() => useRegex.value} onChange={() => toggleSearch("Alt+R")} />
                <Checkbox id="find-wrap" label={() => "Wrap around (Alt+A)"}
                  checked={() => wrapSearch.value} onChange={() => toggleSearch("Alt+A")} />
              </div>
            ) : null}
            <p
              when={message.value !== ""}
              className={dialog.value === "copy-input" ? "" : "terminal-error"}
              role="status"
            >
              {message.value}
            </p>
          </div>
        )}
      </DialogBody>
      <DialogActions>
        <button id="terminal-dialog-close" className="mui-text" onClick={closeDialog}>
          {dialog.value === "preferences" ||
          dialog.value === "about" ||
          dialog.value === "contents" ||
          dialog.value === "copy-input" ||
          dialog.value === "find"
            ? "Close"
            : "Cancel"}
        </button>
        <button
          when={dialog.value === "close-window"}
          className="mui-text"
          onClick={closeCurrentOnly}
        >
          Close Tab
        </button>
        <button
          id="terminal-help-shortcuts"
          when={dialog.value === "contents"}
          className="mui-filled"
          onClick={showShortcuts}
        >
          Keyboard Shortcuts
        </button>
        <button
          when={dialog.value === "find"}
          disabled={!input.value}
          className="mui-text"
          onClick={() => search(1, input.value)}
        >
          Next
        </button>
        <button
          when={dialog.value !== "about" && dialog.value !== "contents" && dialog.value !== "preferences" &&
            dialog.value !== "encoding" && dialog.value !== "set-encoding" && !offered(entry).length}
          disabled={dialog.value === "find" && !input.value}
          className="mui-filled"
          onClick={applySetting}
        >
          {dialog.value === "close-window"
            ? "Close Window"
            : dialog.value === "close-job" ? "Close Tab"
            : dialog.value === "copy-input" || dialog.value === "signal"
              ? "Send"
              : dialog.value === "confirm-paste"
                ? "Paste"
                : dialog.value === "close-others"
                  ? "Close Other Tabs"
                  : dialog.value === "find"
                    ? "Previous"
                    : "Save"}
        </button>
      </DialogActions>
    </Dialog>
  );
}

const tabContextItems: MenuItem[] = [
  { id: "rename", label: "Set Title…", accessKey: "S" },
  { id: "title-color", label: "Set Title Color…", accessKey: "l" },
  { id: "left", label: "Move Tab Left", accessKey: "L" },
  { id: "right", label: "Move Tab Right", accessKey: "R" },
  { id: "read-only", label: "Toggle Read-Only", accessKey: "y" },
  { id: "detach", label: "Detach Tab", accessKey: "D" },
  { id: "close-others", label: "Close Other Tabs…", accessKey: "O" },
  close,
  newTab
];

const contextItems: MenuItem[] = [
  { id: "open-link", label: "Open Link", link: true },
  { id: "copy-link", label: "Copy Link Address", link: true },
  copyItem,
  copyHtmlItem,
  pasteItem,
  { id: "read-only", label: "Toggle Read-Only", accessKey: "y" },
  { id: "primary", label: "Paste Primary Selection", accessKey: "S" },
  selectAll,
  find,
  preferences,
  { id: "menubar", label: "Toggle Menubar", accessKey: "M" },
  newTab
];

function showTabs(): boolean {
  return (
    available &&
    (tabs.value.length > 1 ||
      (revision.value >= 0 &&
        value(launch.dropdown ? "dropdown_always_show_tabs" : "always_show_tabs") === "true"))
  );
}

// A sliding drop-down shows the lower part of its unchanged contents.
function contentStyle(): string {
  return contentHeight.value
    ? `position:absolute;left:0;bottom:0;height:${contentHeight.value}px`
    : "height:100%";
}

// The window starts see-through, which it cannot become later.
function windowBackground(): string {
  return launch.preferences || (initialized && !seeThrough.value) ? "#000000" : "transparent";
}

function appStyle(): string {
  const find = dialog.value === "find" ? Number(value("find_opacity")) / 100 : 1;
  return `${appearance.style()};${contentStyle()};--terminal-dialog-opacity:${find}` +
    (seeThrough.value ? ";background:transparent" : "");
}

function accessLabel(label: string, key = "") {
  const place = value("disable_menu_mnemonics") === "true" || !key ? -1 : label.indexOf(key);
  if (place < 0) return <span>{label}</span>;
  return (
    <span>
      {label.slice(0, place)}
      <span className="mui-access-key">{label.charAt(place)}</span>
      {label.slice(place + 1)}
    </span>
  );
}

// The active tab whose finished command can run again.
function finishedTab(): Tab | undefined {
  const index = tabIndex(active.value);
  return index >= 0 && tabs.value[index].offerRelaunch ? tabs.value[index] : undefined;
}

function dismissRelaunch(forever: boolean): void {
  const tab = finishedTab();
  if (tab) tab.offerRelaunch = false;
  if (forever && !save("show_relaunch", "false"))
    notice.value = "Could not write the Terminal configuration.";
  revision.value++;
  focus("terminal-pane");
}

function relaunchText(): string {
  const tab = finishedTab();
  if (!tab) return "";
  return tab.status > 128
    ? `The command was ended by signal ${tab.status - 128}.`
    : `The command finished with status ${tab.status}.`;
}

function paneStyle(): string {
  return mouseHidden.value && !dialog.value && !menu.value && !context.value
    ? "cursor:none"
    : "";
}

const terminalOutput = (
  <TerminalView
    id="terminal-pane"
    session={() => (active.value ? { pool, id: active.value } : null)}
    poll={false}
    interactive={false}
    blink={() =>
      value("cursor_blink") === "false" ||
      Math.floor((time - lastInput) / 500) % 2 === 0
    }
    textVisible={() => {
      const mode = value("text_blink");
      return mode === "never" || (mode !== "always" && (mode === "focused") !== focused) ||
        Math.floor(time / 500) % 2 === 0;
    }}
    className={
      linkHovered.value ? "terminal-pane terminal-link-hover" : "terminal-pane"
    }
    style={paneStyle()}
    role="tabpanel"
    aria-label="Terminal output"
    onPointerDown={pointerDown}
    onPointerMove={pointerMove}
    onPointerUp={pointerUp}
    onPointerCancel={pointerUp}
    onPointerEnter={(event: PointerEvent) => {
      pointerInside = true;
      setLinkHover(linkAt(event) !== "");
    }}
    onPointerLeave={() => {
      pointerInside = false;
      showMouse();
      setLinkHover(false);
    }}
    onWheel={wheel}
    onContextMenu={openContext}
  />
);

export default (
  <window
    title={windowTitle()}
    windowClass={launch.windowClass}
    windowRole={launch.role}
    startupId={launch.startupId}
    display={launch.display}
    windowIcon={windowArtwork && windowArtwork.ok ? windowArtwork.image : undefined}
    w={launch.preferences ? 590 : launch.width}
    h={launch.preferences ? 580 : launch.height}
    bg={windowBackground()}
    decorated={launch.borders}
    alwaysOnTop={launch.dropdown && value("dropdown_keep_above") === "true"}
    maximized={launch.maximize && !launch.dropdown}
    fullscreen={launch.fullscreen}
    minimized={launch.minimize && !launch.dropdown}
    utility={launch.dropdown}
    severalWindows={true}
    onCloseRequest={requestClose}
  >
    <main
      className={`${appearance.className()} terminal-app${
        altHeld.value || (keyboardMenu.value && menu.value) ? "" : " terminal-hide-keys"
      }`}
      style={appStyle()}
      onKeyDown={key}
      onFrame={frame}
    >
      <header
        id="terminal-menubar"
        className="terminal-menubar"
        tabIndex={-1}
        when={!launch.preferences && (menubar.value || menu.value !== "")}
        aria-label="Terminal menu"
      >
        {groups.map((group) => (
          <Menu
            id={`terminal-menu-${group.id}`}
            label={() => group.label}
            trigger={() => accessLabel(group.label, group.accessKey)}
            items={() => menuItems(group.id, group.items)}
            open={() => menu.value === group.id}
            onOpenChange={(open: boolean) => {
              if (open || menu.value === group.id) {
                menu.value = open ? group.id : "";
                if (open) keyboardMenu.value = false;
              }
            }}
            onSelect={command}
            triggerClassName="terminal-menu-trigger"
            width={group.id === "terminal" ? 276 : 248}
            maxHeight={() => 440}
          />
        ))}
      </header>
      <div
        className="terminal-menubar"
        when={!launch.preferences && toolbar.value && available}
        role="toolbar"
        aria-label="Terminal actions"
      >
        <button className="terminal-menu-trigger" onClick={() => command("new")}>
          New Tab
        </button>
        <button className="terminal-menu-trigger" onClick={() => command("window")}>
          New Window
        </button>
        <button className="terminal-menu-trigger" onClick={() => command("copy")}>
          Copy
        </button>
        <button className="terminal-menu-trigger" onClick={() => command("paste")}>
          Paste
        </button>
        <button className="terminal-menu-trigger" onClick={() => command("find")}>
          Find
        </button>
        <button className="terminal-menu-trigger" onClick={() => command("previous-tab")}>
          Previous Tab
        </button>
        <button className="terminal-menu-trigger" onClick={() => command("next-tab")}>
          Next Tab
        </button>
        <button className="terminal-menu-trigger" onClick={() => command("preferences")}>
          Preferences
        </button>
        <button className="terminal-menu-trigger" onClick={() => command("contents")}>
          Help
        </button>
      </div>
      <div
        className={`terminal-content tabs-${tabPosition.value}${slimTabs.value ? " slim-tabs" : ""}`}
      >
        <div
          className="terminal-tabs"
          when={!launch.preferences && showTabs()}
          role="tablist"
          onWheel={(event: WheelEvent) => {
            if (mods(event)) return false;
            const delta = event.deltaY || event.deltaX;
            if (!delta) return false;
            const target = tabIndex(active.value) + (delta > 0 ? 1 : -1);
            if (target >= 0 && target < tabs.value.length)
              activate(tabs.value[target].id);
            return true;
          }}
          aria-label="Terminal tabs"
        >
          {tabs.value.map((tab) => (
            <div
              className={tab.id === active.value ? "terminal-tab active" : "terminal-tab"}
              key={tab.id}
            >
              <button
                id={`terminal-tab-${tab.id}`}
                style={tabColor(tab) ? `color:${tabColor(tab)}` : ""}
                role="tab"
                aria-selected={tab.id === active.value}
                aria-controls="terminal-pane"
                onClick={() => {
                  if (!dialog.value) activate(tab.id);
                }}
                pointerMiddle={true}
                onPointerDown={(event: PointerEvent) => {
                  if (event.button === 1 && value("middle_click_closes_tab") === "true") {
                    requestCloseTab(tab.id);
                  } else if (event.button === 0) {
                    activate(tab.id);
                    if (tabClick === tab.id && time - tabClickTime < 400) {
                      tabClick = 0;
                      beginDialog("rename");
                    } else {
                      tabClick = tab.id;
                      tabClickTime = time;
                      dragTab = tab.id;
                    }
                  }
                }}
                onContextMenu={(event: PointerEvent) => openTabContext(event, tab.id)}
                onPointerMove={moveTab}
                onPointerUp={endTabDrag}
                onPointerCancel={cancelTabDrag}
              >
                {tab.bell ? "● " : ""}{title(tab)}
                {tab.readOnly ? " [Read-Only]" : ""}
              </button>
              <button
                when={revision.value >= 0 && value("tab_close_buttons") === "true"}
                className="terminal-tab-close"
                aria-label={`Close ${title(tab)}`}
                onClick={() => {
                  requestCloseTab(tab.id);
                }}
              >
                ×
              </button>
            </div>
          ))}
          <button
            className="terminal-tab-new"
            aria-label="New tab"
            disabled={!available}
            onClick={() => {
              command("new");
            }}
          >
            +
          </button>
          <button
            className="terminal-tab-new terminal-keep-open"
            when={launch.dropdown}
            aria-pressed={keepOpen.value}
            onClick={() => {
              keepOpen.value = !keepOpen.value;
              focus("terminal-pane");
            }}
          >
            {keepOpen.value ? "✓ Keep Open" : "Keep Open"}
          </button>
          <button
            className="terminal-tab-new"
            when={launch.dropdown}
            onClick={() => command("preferences")}
          >
            Preferences
          </button>
        </div>
        <div className="terminal-body">
          <div className="terminal-relaunch" when={!!finishedTab()} role="status">
            <span>{relaunchText()}</span>
            <button id="terminal-relaunch" onClick={() => command("relaunch")}>Relaunch</button>
            <button id="terminal-relaunch-never" onClick={() => dismissRelaunch(true)}>Do not ask again</button>
            <button aria-label="Close" onClick={() => dismissRelaunch(false)}>×</button>
          </div>
          {terminalOutput}
        </div>
      </div>
      <p className="terminal-notice" when={bellUntil.value > 0}>Bell</p>
      <p className="terminal-notice" when={notice.value !== ""} role="status">
        {notice.value}
      </p>
      <Popover
        id="terminal-context"
        open={() => context.value}
        position={() => contextPosition.value}
        onClose={() => {
          context.value = false;
          focus("terminal-pane");
        }}
        width={245}
        className="mui-menu"
      >
        <div role="menu" aria-label="Terminal actions">
          {(tabContext.value ? tabContextItems : contextItems).map((item) => (
            <button
              id={`terminal-context-${item.id}`}
              when={!item.link || contextLink.value !== ""}
              role="menuitem"
              className="mui-menu-item"
              onClick={() => {
                command(item.id);
              }}
            >
              {accessLabel(shortcutLabel(item.id, item.label), item.accessKey)}
            </button>
          ))}
        </div>
      </Popover>
      {terminalDialog()}
    </main>
  </window>
);
