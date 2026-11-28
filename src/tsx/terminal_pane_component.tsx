import { WidgetProps } from "kryon/tsx/widget";
import * as Native from "terminal/terminal_pane_widget";

export function TerminalPane(widget: WidgetProps<Native.TerminalPane>): Native.TerminalPaneResult {
    return Native.DrawTerminalPane(widget.session, widget.props);
}
