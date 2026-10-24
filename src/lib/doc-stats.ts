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

/**
 * Inside a text block only a hard break starts a new line. Other inline
 * leaves (variables, images) are part of the line they sit on.
 */
const lineBreakText = (node: ProseMirrorNode) => (node.type.name === "hardBreak" ? "\n" : "");

/**
 * 1-based line and column of the cursor. A line starts with every text block
 * and after every hard break or newline in the text (code blocks).
 */
export function cursorLineCol(state: EditorState): { line: number; col: number } {
  const text = state.doc.textBetween(0, state.selection.from, "\n", lineBreakText);
  let line = 1;
  let lastBreak = -1;
  for (let i = text.indexOf("\n"); i !== -1; i = text.indexOf("\n", i + 1)) {
    line++;
    lastBreak = i;
  }
  return { line, col: text.length - lastBreak };
}

/**
 * Where line `line` (1-based) starts, with the same lines as
 * {@link cursorLineCol}. Past the last line it gives the start of the last.
 */
export function positionOfLine(doc: ProseMirrorNode, line: number): number {
  const target = Math.max(1, Math.floor(line));
  let current = 0;
  let lastStart = 1;
  let found: number | null = null;

  const startLine = (pos: number) => {
    current++;
    lastStart = pos;
    if (current === target) found = pos;
  };

  doc.descendants((node, pos) => {
    if (found !== null) return false;
    if (node.isTextblock) {
      startLine(pos + 1);
      return found === null;
    }
    if (node.isText) {
      const text = node.text ?? "";
      for (let i = text.indexOf("\n"); i !== -1 && found === null; i = text.indexOf("\n", i + 1)) {
        startLine(pos + i + 1);
      }
      return false;
    }
    if (node.type.name === "hardBreak") {
      startLine(pos + 1);
      return false;
    }
    return true;
  });

  return found ?? lastStart;
}
