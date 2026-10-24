/**
 * The live code views, one per pane at most.
 *
 * A code tab's text lives in CodeMirror while it is shown; the store's
 * `tab.content` is only refreshed on save and on unmount. Saves, menu commands
 * and workspace search reach the live view through here instead of reading a
 * stale copy, the way TipTap tabs go through the pane's editor.
 */

export interface CodeViewHandle {
  getText(): string;
  undo(): void;
  redo(): void;
  openSearch(replace: boolean): void;
  gotoLine(): void;
  revealLine(line: number): void;
}

const views: [{ tabId: string; handle: CodeViewHandle } | null, { tabId: string; handle: CodeViewHandle } | null] = [null, null];
const pendingReveals = new Map<string, number>();

export function registerCodeView(paneIndex: 0 | 1, tabId: string, handle: CodeViewHandle): () => void {
  const entry = { tabId, handle };
  views[paneIndex] = entry;
  return () => {
    if (views[paneIndex] === entry) views[paneIndex] = null;
  };
}

export function getCodeView(paneIndex: 0 | 1): { tabId: string; handle: CodeViewHandle } | null {
  return views[paneIndex];
}

/** The text of the mounted view showing `tabId`, or null when none shows it. */
export function liveCodeText(tabId: string): string | null {
  const entry = views.find((v) => v?.tabId === tabId);
  return entry ? entry.handle.getText() : null;
}

/** Asks the code view that will show `path` to put the cursor on `line` once mounted. */
export function setPendingReveal(path: string, line: number): void {
  pendingReveals.set(path, line);
}

export function takePendingReveal(path: string): number | null {
  const line = pendingReveals.get(path);
  if (line === undefined) return null;
  pendingReveals.delete(path);
  return line;
}
