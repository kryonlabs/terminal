import { Rectangle } from "kryon/geometry";
import { ImageFit } from "kryon/image";
import { PaintRoundedFill } from "kryon/paint_queue";
import { Session } from "kryon/session";
import * as NativeTabs from "kryon/tab_bar";
import { Wrap } from "kryon/text";
import { TreeCurrentParent } from "kryon/tree";
import { Image } from "kryon/tsx/image";
import { TabBar } from "kryon/tsx/tab_bar";
import { Text } from "kryon/tsx/text";
import { TerminalPane } from "terminal/tsx/terminal_pane";
import { TerminalPaneScrollIndicator } from "terminal/tsx/terminal_pane_scroll_indicator";
import { TextUntilNul } from "std/text_buffer";
import * as Chrome from "app_chrome";
import { DrawDialogs } from "app_terminal_prompts";
import { DrawMenu } from "app_terminal_menu";
import * as Records from "app_session";
import * as Tabs from "app_sessions";
import * as State from "app_state";
import * as Raster from "app_terminal_view";
import { TerminalPaneContentBounds } from "terminal_pane_widget";
import { GetTerminalPaneThemeColors } from "terminal_pane_profile_colors";

function DrawTabs(frame: Session, app: NativeRef<State.State>, bounds: Rectangle, input: Raster.ViewInput): void {
    let tabs: [NativeTabs.Tab, NativeTabs.Tab, NativeTabs.Tab, NativeTabs.Tab,
        NativeTabs.Tab, NativeTabs.Tab, NativeTabs.Tab, NativeTabs.Tab] = [
        nativeInit<NativeTabs.Tab>({}), nativeInit<NativeTabs.Tab>({}),
        nativeInit<NativeTabs.Tab>({}), nativeInit<NativeTabs.Tab>({}),
        nativeInit<NativeTabs.Tab>({}), nativeInit<NativeTabs.Tab>({}),
        nativeInit<NativeTabs.Tab>({}), nativeInit<NativeTabs.Tab>({}),
    ];
    for (let index = s32(0); index < app.session_count; index += s32(1)) {
        nativeSet(tabs, index, nativeInit<NativeTabs.Tab>({key: u64(s32(1500) + index), label: Records.Title(nativeRef(nativeAt(app.sessions, index))),
            closeable: app.session_count > s32(1)}));
    }
    const result = <TabBar session={frame} tabs={nativeSlice(tabs, s32(0), app.session_count)} props={{
        key: u64(1500), bounds: bounds, scale: app.scale, selected_index: app.active,
        min_tab_width: s32(float32(72) * app.scale), max_tab_width: s32(float32(280) * app.scale),
        scroll_offset: app.tab_scroll, focus_selected: true, reorder_enabled: true,
        dragging: app.tab_dragging, drag_from: app.tab_drag_from,
        last_clicked_index: app.tab_last_clicked_index, last_clicked_at: app.tab_last_clicked_at,
        last_click_valid: app.tab_last_click_valid,
        input: {now: float32(input.now), middle_click: input.middle_pressed, middle_x: input.middle_x, middle_y: input.middle_y},
    }}/>;
    app.tab_scroll = result.scroll_offset;
    app.tab_dragging = result.dragging;
    app.tab_drag_from = result.drag_from;
    app.tab_last_clicked_index = result.last_clicked_index;
    app.tab_last_clicked_at = result.last_clicked_at;
    app.tab_last_click_valid = result.last_click_valid;
    if (result.reordered_from >= s32(0) && result.reordered_to >= s32(0)) {
        Tabs.Move(app, result.reordered_from, result.reordered_to);
        app.tab_last_click_valid = false;
    } else if (result.middle_clicked_index >= s32(0) && app.config.middle_click_closes_tab !== s32(0)) {
        Tabs.Close(app, result.middle_clicked_index);
        app.tab_last_click_valid = false;
    } else if (result.closed_index >= s32(0)) {
        Tabs.Close(app, result.closed_index);
        app.tab_last_click_valid = false;
    } else if (result.double_clicked_index >= s32(0) && result.double_clicked_index < app.session_count) {
        const index = result.double_clicked_index;
        app.rename_index = index;
        app.rename_focused = true;
        Records.CopyText(nativeSlice(app.rename_text), Records.Title(nativeRef(nativeAt(app.sessions, index))));
        app.rename_cursor = s32(TextUntilNul(nativeSlice(app.rename_text)).count);
        app.rename_text_anchor = app.rename_cursor;
        app.rename_scroll_x = s32(0);
        app.rename_anchor = result.selected_tab_bounds;
        Tabs.SetActive(app, index);
    } else if (result.activated_index >= s32(0)) {
        Tabs.SetActive(app, result.activated_index);
    }
}

export function Draw(frame: Session, app: NativeRef<State.State>, bounds: Rectangle, input: Raster.ViewInput,
    persist: boolean = true): Raster.ViewResult {
    if (!Raster.FrameReady(frame, app)) { return nativeInit<Raster.ViewResult>({node: s32(-1)}); }
    PaintRoundedFill(frame, TreeCurrentParent(frame), bounds, 0, s32(0), Raster.Opaque(app.palette.background));
    const menuHeight = Chrome.MenuBarHeight(app);
    const tabHeight = Chrome.TabBarHeight(app);
    if (tabHeight > s32(0)) {
        DrawTabs(frame, app, {x: bounds.x, y: bounds.y + float32(menuHeight), width: bounds.width,
            height: float32(tabHeight)}, input);
    }
    const viewport = TerminalPaneContentBounds(bounds, Chrome.Height(app), s32(0), app.scale);
    {
        const path = TextUntilNul(nativeSlice(app.config.background_image));
        if (path !== "" && viewport.width > 0 && viewport.height > 0) {
            <Image session={frame} props={{key: u64(1401), asset_path: path, bounds: viewport, fit: ImageFit.ImageFitCover}}/>;
        }
    }
    const pane = <TerminalPane session={frame} props={{key: u64(1400), bounds: viewport, host_paints: true}}/>;
    const theme = GetTerminalPaneThemeColors();
    const active = Tabs.Active(app);
    if (active !== null) {
        Raster.PaintGrid(frame, pane.node, app, viewport, active, theme, input.now);
        if (active.scroll_offset > s32(0)) {
            <TerminalPaneScrollIndicator session={frame} node={pane.node} scale={app.scale}
                props={{viewport: viewport, scroll_offset: active.scroll_offset,
                    font_size: s32(float32(13) * app.scale), colors: theme}}/>;
        }
    } else {
        PaintRoundedFill(frame, pane.node, viewport, 0, s32(0), Raster.Opacity(theme.background, app.config.background_opacity));
        <Text session={frame} props={{key: u64(1402), text: "Starting terminal...", size: app.config.font_size,
            bounds: {x: viewport.x + float32(10), y: viewport.y + float32(10), width: viewport.width - float32(20),
                height: float32(24) * app.scale}, wrap: Wrap.TextWrapNone}}/>;
    }
    // Submit popups after the pane so they receive input over the grid and tabs.
    if (menuHeight > s32(0)) {
        DrawMenu(frame, app, {x: bounds.x, y: bounds.y, width: bounds.width, height: float32(menuHeight)},
            persist, input.menu_key_fresh);
    }
    return {node: pane.node, font_changed: DrawDialogs(frame, app, persist)};
}
