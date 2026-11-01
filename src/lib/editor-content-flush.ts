/**
 * The rich-text editor writes its HTML into the store lazily: once typing
 * pauses, not on every keystroke (see TipTapEditor). Until then `tab.content`
 * can lag behind the live editor by a fraction of a second.
 *
 * Saving never minds, since every save path reads the live editor. Store
 * actions that copy, move or merge tab objects do mind: they would carry the
 * stale content along. They call flushEditorContent() first, which makes every
 * mounted editor write its pending HTML synchronously. A code view, which
 * writes its text only when it goes, hands it over the same way.
 */
const flushers = new Set<() => void>();

export function registerContentFlusher(flush: () => void): () => void {
  flushers.add(flush);
  return () => {
    flushers.delete(flush);
  };
}

export function flushEditorContent(): void {
  flushers.forEach((flush) => flush());
}
