import { Session } from "kryon/session";
import * as Native from "terminal/terminal_pane_widget";
import { TerminalPane } from "terminal/tsx/terminal_pane";

export function TerminalView(session: Session, props: Native.TerminalPane): Native.TerminalPaneResult {
    return TerminalPane({session: session, props: props});
}
