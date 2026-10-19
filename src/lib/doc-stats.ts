import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { EditorState } from "@tiptap/pm/state";

// Same text extraction and counting as TipTap's CharacterCount defaults, but
// cached per document. ProseMirror documents are immutable, so the node itself
// is a safe cache key: the status bar, the session stats and anything else that
// asks during the same transaction share one full-text walk instead of each
// doing their own.
const wordCache = new WeakMap<ProseMirrorNode, number>();
const charCache = new WeakMap<ProseMirrorNode, number>();

export function countWords(doc: ProseMirrorNode): number {
  let words = wordCache.get(doc);
  if (words === undefined) {
    const text = doc.textBetween(0, doc.content.size, " ", " ");
    words = text.split(" ").filter((word) => word !== "").length;
    wordCache.set(doc, words);
  }
  return words;
}

export function countCharacters(doc: ProseMirrorNode): number {
  let chars = charCache.get(doc);
  if (chars === undefined) {
    chars = doc.textBetween(0, doc.content.size, undefined, " ").length;
    charCache.set(doc, chars);
  }
  return chars;
}

/** 1-based line and column of the cursor, counting block breaks as new lines. */
export function cursorLineCol(state: EditorState): { line: number; col: number } {
  const text = state.doc.textBetween(0, state.selection.from, "\n", "\n");
  let line = 1;
  let lastBreak = -1;
  for (let i = text.indexOf("\n"); i !== -1; i = text.indexOf("\n", i + 1)) {
    line++;
    lastBreak = i;
  }
  return { line, col: text.length - lastBreak };
}
