import { Rectangle } from "kryon/geometry";
import * as Keys from "kryon/input_protocol";
import { TypedTextTake } from "kryon/key_input";
import { MenuGroup, MenuItem, MenuItemKind, MenuStateInit, Props } from "kryon/menu";
import { Session } from "kryon/session";
import { KeyboardModifiers, KeyboardTake } from "kryon/tree_input";
import { Menu } from "kryon/tsx/menu";
import * as Actions from "app_commands";
import { InputBuffer } from "app_dialog";
import { HandleMenuKey } from "app_menu";
import { State } from "app_state";
import * as Engine from "terminal";

function Item(command: Actions.Command, label: string, accelerator: string = ""): MenuItem {
    return nativeInit<MenuItem>({id: s32(command), label: label, accelerator: accelerator});
}

export function DrawMenu(frame: Session, app: NativeRef<State>, bounds: Rectangle,
    persist: boolean, fresh: boolean): void {
    if (!app.launch.show_menubar) { MenuStateInit(nativeRef(app.menu)); return; }
    let props: Props = nativeInit<Props>({key: u64(1200), bounds: bounds, scale: app.scale});
    const owned = app.menu.focused || app.menu.open_index >= s32(0);
    if (owned) {
        const key = KeyboardTake(frame);
        if (!HandleMenuKey(app, key, KeyboardModifiers(frame), fresh)) {
            props.input.up = key === Keys.KeyUp; props.input.down = key === Keys.KeyDown;
            props.input.left = key === Keys.KeyLeft; props.input.right = key === Keys.KeyRight;
            props.input.home = key === Keys.KeyHome; props.input.end = key === Keys.KeyEnd;
            props.input.enter = key === Keys.KeyEnter; props.input.space = key === s32(32);
            props.input.escape = key === Keys.KeyEscape;
        }
    }
    const separator: MenuItem = nativeInit<MenuItem>({kind: MenuItemKind.MenuSeparator});
    const file: [MenuItem, MenuItem, MenuItem, MenuItem] = [
        Item(Actions.Command.NewTab, "New Tab", "Ctrl+Shift+T"),
        Item(Actions.Command.CloseTab, "Close Tab", "Ctrl+Shift+W"), separator,
        Item(Actions.Command.Quit, "Quit", "Ctrl+Shift+Q"),
    ];
    const edit: [MenuItem, MenuItem, MenuItem, MenuItem, MenuItem, MenuItem, MenuItem] = [
        Item(Actions.Command.Copy, "Copy", "Ctrl+Shift+C"),
        Item(Actions.Command.Paste, "Paste", "Ctrl+Shift+V"),
        Item(Actions.Command.SelectAll, "Select All", "Ctrl+Shift+A"), separator,
        Item(Actions.Command.Find, "Find", "Ctrl+Shift+F"),
        Item(Actions.Command.FindNext, "Find Next", "Ctrl+Shift+G"),
        Item(Actions.Command.FindPrevious, "Find Previous", "Ctrl+Shift+B"),
    ];
    const view: [MenuItem, MenuItem, MenuItem] = [
        Item(Actions.Command.FontIncrease, "Zoom In", "Ctrl++"),
        Item(Actions.Command.FontDecrease, "Zoom Out", "Ctrl+-"),
        Item(Actions.Command.FontReset, "Normal Size", "Ctrl+0"),
    ];
    const radio = MenuItemKind.MenuRadio;
    const cursor: [MenuItem, MenuItem, MenuItem] = [
        nativeInit<MenuItem>({id: s32(Actions.Command.CursorBlock), label: "Block", kind: radio,
            checked: app.config.cursor_style === Engine.TERMINAL_CURSOR_BLOCK}),
        nativeInit<MenuItem>({id: s32(Actions.Command.CursorUnderline), label: "Underline", kind: radio,
            checked: app.config.cursor_style === Engine.TERMINAL_CURSOR_UNDERLINE}),
        nativeInit<MenuItem>({id: s32(Actions.Command.CursorBar), label: "Bar", kind: radio,
            checked: app.config.cursor_style === Engine.TERMINAL_CURSOR_BAR}),
    ];
    const terminal: [MenuItem, MenuItem, MenuItem, MenuItem, MenuItem, MenuItem, MenuItem, MenuItem,
        MenuItem, MenuItem, MenuItem, MenuItem, MenuItem, MenuItem, MenuItem, MenuItem, MenuItem, MenuItem,
        MenuItem, MenuItem, MenuItem, MenuItem, MenuItem, MenuItem, MenuItem, MenuItem, MenuItem, MenuItem, MenuItem] = [
        file[s32(0)], edit[s32(1)], separator,
        Item(Actions.Command.ProfileShell, "Shell..."),
        Item(Actions.Command.ProfileCwd, "Working Directory..."),
        Item(Actions.Command.ProfileFontFile, "Terminal Font..."),
        Item(Actions.Command.ProfileFontSize, "Font Size..."),
        Item(Actions.Command.ProfileScrollback, "Scrollback..."),
        Item(Actions.Command.ProfileForeground, "Foreground Color..."),
        Item(Actions.Command.ProfileBackground, "Background Color..."),
        Item(Actions.Command.ProfileCursorColor, "Cursor Color..."),
        Item(Actions.Command.ProfileSelectionForeground, "Selection Foreground..."),
        Item(Actions.Command.ProfileSelectionBackground, "Selection Background..."),
        nativeInit<MenuItem>({kind: MenuItemKind.MenuSubmenu, label: "Cursor Style", submenu: nativeSlice(cursor)}), separator,
        Item(Actions.Command.ProfileDynamicTitleMode, "Dynamic Title Mode..."),
        Item(Actions.Command.ProfileBackspaceBinding, "Backspace Key..."),
        Item(Actions.Command.ProfileDeleteBinding, "Delete Key..."),
        Item(Actions.Command.ProfileAmbiguousWidth, "Ambiguous Width..."),
        Item(Actions.Command.ProfileAllowBold, "Allow Bold Text..."),
        Item(Actions.Command.ProfileUnlimitedScrollback, "Unlimited Scrollback..."),
        Item(Actions.Command.ProfileAutoHideMouse, "Auto-hide Mouse..."),
        Item(Actions.Command.ProfileMiddleClickCloseTab, "Middle Click Closes Tab..."),
        Item(Actions.Command.ProfileAlwaysShowTabs, "Always Show Tabs..."),
        Item(Actions.Command.ProfileDisableMenuMnemonics, "Disable Menu Access Keys..."),
        Item(Actions.Command.ProfileDisableMenuShortcut, "Disable F10 Menu Shortcut..."),
        Item(Actions.Command.ProfileDisableHelpShortcut, "Disable F1 Help Shortcut..."),
        Item(Actions.Command.ProfileBackgroundOpacity, "Background Opacity..."),
        Item(Actions.Command.ProfileBackgroundImage, "Background Image..."),
    ];
    const tabs: [MenuItem, MenuItem, MenuItem, MenuItem, MenuItem] = [file[s32(0)], file[s32(1)], separator,
        Item(Actions.Command.NextTab, "Next Tab", "Ctrl+Tab"),
        Item(Actions.Command.PreviousTab, "Previous Tab", "Ctrl+Shift+Tab"),
    ];
    const help: [MenuItem] = [Item(Actions.Command.About, "About Terminal")];
    const groups: [MenuGroup, MenuGroup, MenuGroup, MenuGroup, MenuGroup, MenuGroup] = [
        {label: "File", items: nativeSlice(file)},
        {label: "Edit", items: nativeSlice(edit)},
        {label: "View", items: nativeSlice(view)},
        {label: "Terminal", items: nativeSlice(terminal)},
        {label: "Tabs", items: nativeSlice(tabs)},
        {label: "Help", items: nativeSlice(help)},
    ];
    const result = <Menu session={frame} props={props} groups={nativeSlice(groups)} state={nativeRef(app.menu)}/>;
    if (owned || app.menu.focused || app.menu.open_index >= s32(0)) {
        let ignored: InputBuffer = nativeInit<InputBuffer>({});
        TypedTextTake(frame, nativeSlice(ignored.bytes));
    }
    if (result.activated_id > s32(0)) { Actions.ExecuteMenuItem(app, result.activated_id, persist); }
}
