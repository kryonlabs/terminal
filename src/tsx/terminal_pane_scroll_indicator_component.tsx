import { Rectangle } from "kryon/geometry";
import * as Native from "terminal/terminal_pane_widget";

export function TerminalPaneScrollIndicator(widget: Native.TerminalPaneScrollIndicatorProps): Rectangle {
    return Native.DrawTerminalPaneScrollIndicator(widget.session, widget.node, widget.props, widget.scale);
}
