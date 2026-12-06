import { ButtonEmphasis, ButtonTone } from "kryon/control_props";
import { KeyEnter, KeyEscape } from "kryon/input_protocol";
import { TextFieldInputFor, TypedTextTake } from "kryon/key_input";
import * as NativeModal from "kryon/modal";
import { Session } from "kryon/session";
import * as NativeField from "kryon/text_field";
import { TreeCurrentParent, TreePrevious } from "kryon/tree";
import { KeyboardModifiers, KeyboardTake } from "kryon/tree_input";
import { WidgetKind } from "kryon/widget_kind";
import { ActionModal } from "kryon/tsx/action_modal";
import { Button } from "kryon/tsx/button";
import { ContextMenu } from "kryon/tsx/context_menu";
import { ResolvedModal } from "kryon/tsx/modal";
import { ControlledTextField } from "kryon/tsx/text_field";
import { TextUntilNul } from "std/text_buffer";
import * as Context from "app_context_menu";
import * as Dialog from "app_dialog";
import * as Profile from "app_profile";
import * as Search from "app_search";
import { SetTitle } from "app_session";
import * as Tabs from "app_sessions";
import { State } from "app_state";
import { TERMINAL_PANE_PROFILE_PROMPT_NONE } from "terminal_pane_profile_types";

function Prompt(session: Session, key: u64, title: string, action: string, output: NativeSlice<u8>,
    cursor: NativeRef<s32>, anchor: NativeRef<s32>, scrollX: NativeRef<s32>, focused: NativeRef<boolean>,
    input: NativeField.Input, scale: float32): s32 {
    if (output.count <= s64(0) || output.count > s64(1024)) { return s32(0); }
    const zoom = scale > 0 ? scale : float32(1);
    let pending: Dialog.PromptEdit = nativeInit<Dialog.PromptEdit>({});
    const pendingEdit = nativeRef(pending);
    const frame = <ResolvedModal session={session} props={{key: key, title: title, scale: zoom,
        width: s32(float32(420) * zoom), height: s32(float32(160) * zoom), has_right_action: true,
        right_label: "Close", dismiss_on_outside: true}} children={(opened: NativeModal.ModalFrameResult): void => {
        if (opened.dismissed || opened.right_clicked) { return; }
        const target = pendingEdit;
        const fieldKey = key + u64(1);
        let fieldBounds = opened.layout.content;
        fieldBounds.height = float32(32) * zoom;
        let fieldInput = input;
        // Request focus when creating a new prompt, without stealing focus on later frames.
        const previous = TreePrevious(session, TreeCurrentParent(session), fieldKey, s32(WidgetKind.WidgetKindTextField));
        fieldInput.focus = input.focus || (nativeDeref(focused) && previous < s32(0));
        const edit = <ControlledTextField session={session} props={{key: fieldKey, focus_id: s32(fieldKey),
            bounds: fieldBounds, value: TextUntilNul(output), cursor: nativeDeref(cursor), anchor: nativeDeref(anchor),
            scroll_x: nativeDeref(scrollX), focused: nativeDeref(focused), max_bytes: s32(output.count) - s32(1), scale: zoom,
            input: fieldInput}}/>;
        target.cursor = edit.cursor;
        target.anchor = edit.anchor;
        target.scroll_x = edit.scroll_x;
        target.focused = edit.focused;
        Dialog.SaveEdit(edit.edit, nativeRef(target.edit));
        let cancel = opened.layout.content;
        cancel.width = float32(100) * zoom;
        cancel.height = float32(32) * zoom;
        cancel.y = cancel.y + (opened.layout.content.height - cancel.height);
        cancel.x = cancel.x + (opened.layout.content.width - cancel.width * float32(2) - float32(12) * zoom);
        const cancelled = <Button session={session} props={{key: key + u64(2), label: "Cancel", bounds: cancel,
            emphasis: ButtonEmphasis.ButtonEmphasisSoft}}/>;
        let confirm = cancel;
        confirm.x = confirm.x + (cancel.width + float32(12) * zoom);
        const confirmed = <Button session={session} props={{key: key + u64(3), label: action, bounds: confirm,
            emphasis: ButtonEmphasis.ButtonEmphasisFilled, tone: ButtonTone.ButtonToneAccent}}/>;
        if (edit.escaped || cancelled) { target.action = s32(1); }
        else if (edit.committed || confirmed) { target.action = s32(2); }
    }}/>;
    if (frame.dismissed || frame.right_clicked) { return s32(1); }
    if (!frame.opened) { return s32(0); }
    const changed = Dialog.ApplySavedEdit(output, nativeRef(pending.edit));
    if (!pending.edit.changed || changed) {
        nativeSet(cursor, pending.cursor);
        nativeSet(anchor, pending.anchor);
        nativeSet(scrollX, pending.scroll_x);
    }
    nativeSet(focused, pending.focused);
    return pending.action;
}

export function DrawContextMenu(frame: Session, app: NativeRef<State>, persist: boolean): void {
    if (!app.context_menu_open) { return; }
    const active = Tabs.Active(app);
    if (active === null) { app.context_menu_open = false; return; }
    let items: Context.MenuItems = nativeInit<Context.MenuItems>({});
    const count = Context.BuildItems(app, active, nativeSlice(items.values));
    if (count <= s32(0)) { app.context_menu_open = false; return; }
    const escape = KeyboardTake(frame) === KeyEscape;
    let ignored: Dialog.InputBuffer = nativeInit<Dialog.InputBuffer>({});
    TypedTextTake(frame, nativeSlice(ignored.bytes));
    const result = <ContextMenu session={frame} items={nativeSlice(items.values, s32(0), count)} props={{key: u64(1300),
        open: app.context_menu_open, x: float32(app.context_menu_x), y: float32(app.context_menu_y),
        scale: app.scale, escape: escape}}/>;
    app.context_menu_open = result.open;
    if (result.activated_id > s32(0)) { Context.Activate(app, active, result.activated_id, persist); }
}

export function DrawSearch(frame: Session, app: NativeRef<State>): void {
    if (!app.search_visible) { return; }
    const key = KeyboardTake(frame);
    const modifiers = KeyboardModifiers(frame);
    Search.HandleShortcut(app, key, modifiers);
    let typed: Dialog.InputBuffer = nativeInit<Dialog.InputBuffer>({});
    const input = TextFieldInputFor(key, modifiers, TypedTextTake(frame, nativeSlice(typed.bytes)));
    const result = Prompt(frame, u64(9200), "Find", "Find", nativeSlice(app.search_text),
        nativeRef(app.search_cursor), nativeRef(app.search_anchor), nativeRef(app.search_scroll_x),
        nativeRef(app.search_focused), input, app.scale);
    if (result === s32(1)) {
        app.search_visible = false;
        app.search_focused = false;
    } else if (result === s32(2)) {
        if (app.selection.active !== s32(0)) { Search.FindDirection(app, s32(-1)); }
        else { Search.Find(app); }
        app.search_visible = true;
        app.search_focused = true;
    }
}

export function DrawDialogs(frame: Session, app: NativeRef<State>, persist: boolean): boolean {
    DrawContextMenu(frame, app, persist);
    if (app.about_visible) {
        const key = KeyboardTake(frame);
        let ignored: Dialog.InputBuffer = nativeInit<Dialog.InputBuffer>({});
        TypedTextTake(frame, nativeSlice(ignored.bytes));
        const actions: [NativeModal.ActionModalAction] = [nativeInit<NativeModal.ActionModalAction>({key: u64(9101), label: "OK"})];
        const result = <ActionModal session={frame} actions={nativeSlice(actions)} props={{key: u64(9100), title: "Terminal",
            message: "A Kryon terminal application.", scale: app.scale, show_close: true, close_label: "Close"}}/>;
        if (result.action !== s32(0) || key === KeyEscape || key === KeyEnter) { app.about_visible = false; }
    }
    DrawSearch(frame, app);
    let fontChanged = false;
    if (app.profile_prompt !== TERMINAL_PANE_PROFILE_PROMPT_NONE) {
        let typed: Dialog.InputBuffer = nativeInit<Dialog.InputBuffer>({});
        const key = KeyboardTake(frame);
        const input = TextFieldInputFor(key, KeyboardModifiers(frame), TypedTextTake(frame, nativeSlice(typed.bytes)));
        const result = Prompt(frame, u64(9400), Profile.PromptTitle(app.profile_prompt), "Save",
            nativeSlice(app.profile_text), nativeRef(app.profile_cursor), nativeRef(app.profile_anchor),
            nativeRef(app.profile_scroll_x), nativeRef(app.profile_focused), input, app.scale);
        if (result === s32(2)) { fontChanged = Profile.ApplyPrompt(app, persist).font; }
        if (result !== s32(0)) {
            app.profile_prompt = TERMINAL_PANE_PROFILE_PROMPT_NONE;
            app.profile_focused = false;
        }
    }
    if (app.rename_index >= s32(0)) {
        if (app.rename_index < app.session_count) {
            let typed: Dialog.InputBuffer = nativeInit<Dialog.InputBuffer>({});
            const key = KeyboardTake(frame);
            const input = TextFieldInputFor(key, KeyboardModifiers(frame), TypedTextTake(frame, nativeSlice(typed.bytes)));
            const result = Prompt(frame, u64(9300), "Title", "Rename", nativeSlice(app.rename_text),
                nativeRef(app.rename_cursor), nativeRef(app.rename_text_anchor), nativeRef(app.rename_scroll_x),
                nativeRef(app.rename_focused), input, app.scale);
            if (result === s32(2)) {
                SetTitle(nativeRef(nativeAt(app.sessions, app.rename_index)), TextUntilNul(nativeSlice(app.rename_text)));
            }
            if (result === s32(0)) { return fontChanged; }
        }
        app.rename_index = s32(-1);
        app.rename_focused = false;
    }
    return fontChanged;
}
