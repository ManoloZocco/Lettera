/**
 * The line break a file uses, so CodeMirror splits and joins lines with it and
 * the text comes back byte for byte (its default would turn \r\n into \n).
 * Read the text with `state.sliceDoc()`: `doc.toString()` always joins with \n.
 */
export function detectLineSeparator(text: string): "\r\n" | "\n" | "\r" {
  if (text.includes("\r\n")) return "\r\n";
  if (text.includes("\r")) return "\r";
  return "\n";
}
