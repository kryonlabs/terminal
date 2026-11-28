import * as App from "kryon/app";
import { Rectangle } from "kryon/geometry";
import { PaintClippedLabel } from "kryon/paint_queue";
import { Session } from "kryon/session";
import * as NativeTabs from "kryon/tab_bar";
import { KeyboardModifiers, KeyboardTake } from "kryon/tree_input";
import { Box } from "kryon/tsx/box";
import { Button } from "kryon/tsx/button";
import { TabBar } from "kryon/tsx/tab_bar";
import * as Screen from "app_zx_screen";
import { GetTerminalPaneThemeColors } from "terminal_pane_profile_colors";

function DrawTabs(frame: Session, viewport: Rectangle, grid: Screen.Grid): void {
    const state = Screen.ReadTabs();
    const width = viewport.width - float32(42);
    const height = float32(Screen.TabHeight);
    const labels: [string, string, string, string, string, string, string, string] =
        ["Shell 1", "Shell 2", "Shell 3", "Shell 4", "Shell 5", "Shell 6", "Shell 7", "Shell 8"];
    let entries: [NativeTabs.Tab, NativeTabs.Tab, NativeTabs.Tab, NativeTabs.Tab,
        NativeTabs.Tab, NativeTabs.Tab, NativeTabs.Tab, NativeTabs.Tab] = [{}, {}, {}, {}, {}, {}, {}, {}];
    for (let index = s32(0); index < state.count; index += s32(1)) {
        entries[index] = {key: Screen.TabKey(index), label: labels[index], closeable: true};
    }
    if (state.count > s32(0) && width > 0) {
        const result = <TabBar session={frame} tabs={nativeSlice(entries, s32(0), state.count)} props={{key: u64(5),
            bounds: {x: viewport.x, y: viewport.y, width: width, height: height}, selected_index: state.selected,
            scale: 1.0, min_tab_width: s32(72), max_tab_width: s32(200), scroll_offset: state.scroll,
            reorder_enabled: true, dragging: state.dragging, drag_from: state.drag_from}}/>;
        Screen.SetTabDrag(result.scroll_offset, result.dragging, result.drag_from);
        if (result.reordered_from >= s32(0)) { Screen.MoveTab(result.reordered_from, result.reordered_to); }
        if (result.activated_index >= s32(0)) { Screen.ChooseTab(result.activated_index); }
        if (result.closed_index >= s32(0)) { Screen.CloseTab(result.closed_index); }
    }
    const current = Screen.ReadTabs();
    const added = <Button session={frame} props={{key: u64(6), label: "+", disabled: current.count >= current.capacity,
        bounds: {x: viewport.x + width + float32(4), y: viewport.y + float32(2), width: 36,
            height: height - float32(4)}}}/>;
    if (added) { Screen.NewTab(grid); }
}

export function Frame(frame: Session, viewport: Rectangle): s32 {
    const grid = Screen.Layout(viewport);
    Screen.StartOnce(grid);
    const key = KeyboardTake(frame);
    const modifiers = KeyboardModifiers(frame);
    const shortcut = Screen.HandleShortcuts(key, modifiers, grid);
    DrawTabs(frame, viewport, grid);
    const theme = GetTerminalPaneThemeColors(true);
    const node = <Box session={frame} props={{key: u64(1), bounds: grid.bounds, fill: theme.background}}/>;
    if (Screen.ReadTabs().count === s32(0)) {
        PaintClippedLabel(frame, node, "Open a shell with + or Ctrl+Shift+T", s32(grid.bounds.x), s32(grid.bounds.y),
            Screen.FontSize(), theme.text, grid.bounds);
        return s32(0);
    }
    return Screen.PaintGrid(frame, node, grid, theme, key, modifiers, shortcut);
}

function Draw(frame: App.Frame): void {
    const session: Session = {slot: frame.slot, epoch: frame.epoch};
    Frame(session, frame.viewport);
}

export function main(): s32 {
    return App.Run({title: "Terminal"}, Draw);
}
