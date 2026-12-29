import { monitorBounds, setWindowBounds, signal, viewport } from "ziran";
import { value } from "./settings";
import { control } from "./windows";

interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const keepOpen = signal(false);
// The contents keep their full height while the window slides, so the shell
// sees no change of its size. Zero follows the window.
export const contentHeight = signal(0);

let monitor: Area | undefined;
let area: Area | undefined;
let shown = true;
let focused = false;
let lostFocus = 0;
let filled = false;
// The visible height, and the direction and start of a running animation.
let height = 0;
let slide = 0;
let slideStart = 0;
let slideFrom = 0;
let slideNext = 0;

export function dropDownArea(): Area | undefined {
  if (!monitor || value("dropdown_move_to_active") === "true") monitor = monitorBounds() ?? monitor;
  if (!monitor) return undefined;
  const width = Math.floor((monitor.width * Number(value("dropdown_width"))) / 100);
  const full = Math.floor((monitor.height * Number(value("dropdown_height"))) / 100);
  const left = (monitor.width - width) * Number(value("dropdown_position"));
  const top = (monitor.height - full) * Number(value("dropdown_position_vertical"));
  return {
    x: monitor.x + Math.floor(left / 100),
    y: monitor.y + Math.floor(top / 100),
    width,
    height: full
  };
}

function place(): void {
  if (area && !viewport().fullscreen)
    setWindowBounds(area.x, area.y, area.width, Math.max(1, Math.floor(height)));
}

function animated(): boolean {
  return Number(value("dropdown_animation_time")) > 0 && !viewport().fullscreen;
}

export function showDropDown(now: number): void {
  const visible = shown || slide < 0;
  area = dropDownArea() ?? area;
  if (area) {
    if (!visible) height = 0;
    if (animated() && height < area.height) {
      slide = 1;
      slideStart = now;
      slideFrom = height;
      contentHeight.value = area.height;
    } else {
      slide = 0;
      slideStart = now;
      height = area.height;
    }
  }
  place();
  control("show");
  // Some window managers choose a new place when they map the window.
  place();
  shown = true;
  lostFocus = 0;
}

export function hideDropDown(now: number): void {
  shown = false;
  if (area && animated()) {
    slide = -1;
    slideStart = now;
    slideFrom = height;
    contentHeight.value = area.height;
  } else {
    slide = 0;
    control("hide");
  }
}

export function toggleDropDown(now: number): void {
  // A window that lost the focus just now had it until the user pressed the
  // shortcut for this.
  const active = viewport().focused || (lostFocus > 0 && now - lostFocus < 100);
  if (shown && (active || value("dropdown_toggle_focus") !== "true")) hideDropDown(now);
  else showDropDown(now);
}

/** Place a drop-down after a changed preference. */
export function updateDropDown(): void {
  control("opacity " + value("dropdown_opacity"));
  if (!shown || slide) return;
  area = dropDownArea() ?? area;
  if (area) height = area.height;
  place();
}

export function startDropDown(now: number, fullscreen: boolean): void {
  keepOpen.value = value("dropdown_keep_open") === "true";
  control("opacity " + value("dropdown_opacity"));
  if (fullscreen) {
    area = dropDownArea();
    if (area) height = area.height;
    return;
  }
  shown = false;
  showDropDown(now);
}

/** Follow the focus and draw the animation. BUSY keeps the window open. */
export function dropDownFrame(now: number, busy: boolean): boolean {
  const view = viewport();
  if (focused && !view.focused) {
    lostFocus = now;
    if (shown && !busy && !keepOpen.value) hideDropDown(now);
  } else if (view.focused) {
    lostFocus = 0;
  }
  focused = view.focused;
  if (filled && !view.fullscreen) place();
  filled = view.fullscreen;
  if (!area) return false;
  if (slide) {
    // Every new size wakes this function again, so wait for the next step.
    if (now < slideNext) return false;
    slideNext = now + 1000 / 60;
    const moved = (area.height * (now - slideStart)) / Number(value("dropdown_animation_time"));
    height = Math.max(0, Math.min(area.height, slideFrom + slide * moved));
    if (slide < 0 && height === 0) {
      slide = 0;
      control("hide");
      return true;
    }
    if (slide > 0 && height === area.height) slide = 0;
    place();
    return true;
  }
  // Fill the window again once it has the full size, or if it never gets it.
  if (shown && contentHeight.value &&
      (view.height >= area.height || now - slideStart > 1000)) {
    contentHeight.value = 0;
    return true;
  }
  return false;
}
