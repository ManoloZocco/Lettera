import type { Node as ProseMirrorNode } from "@tiptap/pm/model";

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
