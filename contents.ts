import { filesystem } from "ziran/namespace/filesystem";
import { utf8 } from "ziran/terminal/engine";
import { pointer, selection } from "ziran/terminal/terminal";
import type { SessionPool } from "ziran/terminal/terminal";

// Select All includes scrollback and joins wrapped display rows. Keep the
// snapshot local so saving never publishes terminal output to the clipboard.
export function saveContents(pool: SessionPool, id: number, path: string): string {
  if (path.charAt(0) !== "/" || path.length < 2) return "Enter an absolute file path.";
  const writer = filesystem({ action: "openWrite", path });
  if (!writer.ok) return writer.message;
  const handle = writer.handle;
  if (handle === undefined) return "Could not open the output file.";
  pointer(pool, id, 0, 0, 3, 0, 0);
  const text = selection(pool, id);
  pointer(pool, id, 0, 0, 4, 0, 0);
  // Bound each UTF-8 packet to 64 KiB without splitting a surrogate pair.
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + 16384, text.length);
    const last = text.charCodeAt(end - 1);
    if (end < text.length && last >= 0xd800 && last <= 0xdbff) end--;
    const bytes = utf8(text.slice(start, end));
    const result = filesystem({ action: "write", handle, bytes });
    if (!result.ok || result.count !== bytes.length) {
      filesystem({ action: "close", handle });
      return result.ok ? "Incomplete file write." : result.message;
    }
    start = end;
  }
  const result = filesystem({ action: "finish", handle });
  return result.ok ? "" : result.message;
}
