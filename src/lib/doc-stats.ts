import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { EditorState } from "@tiptap/pm/state";

// Same text extraction and counting as TipTap's CharacterCount defaults, but
// incremental: an edit reuses every block it did not touch, so counts are
// cached per top-level block (and per document, for everyone who asks during
// one transaction). Blocks are joined by a space or by nothing, so their sum
// is the whole text's count.

/** `f`, computed once per node: ProseMirror nodes are immutable. */
function memoByNode<T>(f: (node: ProseMirrorNode) => T): (node: ProseMirrorNode) => T {
  const cache = new WeakMap<ProseMirrorNode, T>();
  return (node) => {
    let value = cache.get(node);
    if (value === undefined) {
      value = f(node);
      cache.set(node, value);
    }
    return value;
  };
}

const blockCounts = memoByNode((block) => {
  // A leaf block (a rule, an image) reads as a single space: one character, no words.
  if (block.isLeaf) return { words: 0, chars: 1 };
  const text = block.textBetween(0, block.content.size, " ", " ");
  const chars = block.textBetween(0, block.content.size, undefined, " ").length;
  return { words: text.split(" ").filter((word) => word !== "").length, chars };
});

const docCounts = memoByNode((doc) => {
  const counts = { words: 0, chars: 0 };
  doc.forEach((block) => {
    const { words, chars } = blockCounts(block);
    counts.words += words;
    counts.chars += chars;
  });
  return counts;
});

export function countWords(doc: ProseMirrorNode): number {
  return docCounts(doc).words;
}

export function countCharacters(doc: ProseMirrorNode): number {
  return docCounts(doc).chars;
}

/**
 * Inside a text block only a hard break starts a new line. Other inline
 * leaves (variables, images) are part of the line they sit on.
 */
const lineBreakText = (node: ProseMirrorNode) => (node.type.name === "hardBreak" ? "\n" : "");

function countNewlines(text: string, end = text.length): number {
  let n = 0;
  for (let i = text.indexOf("\n"); i !== -1 && i < end; i = text.indexOf("\n", i + 1)) n++;
  return n;
}

/** Where lines start inside a block: each text block, hard break and newline. */
const blockLineStarts = memoByNode((block) => {
  let starts = block.isTextblock ? 1 : 0;
  block.descendants((child) => {
    if (child.isTextblock || child.type.name === "hardBreak") starts++;
    else if (child.isText) starts += countNewlines(child.text ?? "");
  });
  return starts;
});

/**
 * 1-based line and column of the cursor. A line starts with every text block
 * and after every hard break or newline in the text (code blocks).
 *
 * The status bar asks on every keystroke, so the line is counted the way
 * {@link countWords} counts: cached per top-level block before the cursor,
 * and walked only inside the block that holds it.
 */
export function cursorLineCol(state: EditorState): { line: number; col: number } {
  const { doc } = state;
  const { $from, from } = state.selection;
  if (!$from.parent.isTextblock) return cursorLineColFromText(state);

  let line = 0;
  const index = $from.index(0);
  for (let i = 0; i < index; i++) line += blockLineStarts(doc.child(i));
  // Inside the top-level block that holds the cursor, up to the cursor.
  const blockStart = $from.before(1);
  doc.nodesBetween(blockStart, from, (node, pos) => {
    if (node.isTextblock || node.type.name === "hardBreak") line++;
    else if (node.isText) line += countNewlines(node.text ?? "", from - pos);
  });

  const text = $from.parent.textBetween(0, $from.parentOffset, "\n", lineBreakText);
  return { line: Math.max(1, line), col: text.length - text.lastIndexOf("\n") };
}

/** The same, from the whole text up to the cursor. */
export function cursorLineColFromText(state: EditorState): { line: number; col: number } {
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
