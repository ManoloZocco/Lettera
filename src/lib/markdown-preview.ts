/**
 * The Markdown preview mode. A `.md` file open in the rich-text editor can be
 * switched to the code view of its source text, and back. Entering keeps the
 * code tab where the rich tab was and opens a read-only preview tab, which
 * renders that text, in the other pane. Leaving saves the text if it changed
 * and puts the rich tab back in the source's place. A Markdown code tab that
 * has no preview (after its preview was closed) only gets one.
 */
import {
  useAppStore,
  isCodeTab,
  isPreviewTab,
  findTabInPanes,
  generateTabId,
  mirrorActivePane,
  richTabFromCode,
  type PaneState,
  type Tab,
} from "@/stores/app-store";
import { codeOpenErrorMessage, loadCodeTabFields } from "@/lib/code-file-open";
import { saveCodeFile, saveCurrentDocument } from "@/lib/tauri";
import { liveCodeText } from "@/lib/code-view-registry";
import { MARKDOWN_EXTENSIONS } from "@/lib/document-formats";
import { flushEditorContent } from "@/lib/editor-content-flush";
import { composeMarkdownFile, htmlToMarkdown } from "@/lib/markdown";
import { NEW_FILE, getExtension } from "@/lib/path-utils";

type State = ReturnType<typeof useAppStore.getState>;
type PaneIndex = 0 | 1;

interface Located {
  tab: Tab;
  pane: PaneIndex;
}

/** A code tab and the preview tab that renders it. */
export interface PreviewPair {
  source: Tab;
  sourcePane: PaneIndex;
  preview: Tab;
  previewPane: PaneIndex;
}

/** Set while a switch is in progress, so a second request cannot start another. */
let switching = false;

function activeTabOf(state: State): Tab | undefined {
  const pane = state.panes[state.activePaneIndex];
  return pane.tabs.find((t) => t.id === pane.activeTabId);
}

/**
 * Whether `tab` shows the same document as `rich`: the same file, or, for an
 * untitled document that has no file, its linked twin (the same twinKey).
 */
function isSameDocument(tab: Tab, rich: Tab): boolean {
  if (rich.path === NEW_FILE) return rich.twinKey !== undefined && tab.twinKey === rich.twinKey;
  return tab.path === rich.path;
}

/**
 * The layout after leaving the preview mode: the rich tab takes the source's
 * place, and the preview tab is removed from its pane.
 */
function layoutAfterLeaving(state: State, source: Located, preview: Located, rich: Tab): Partial<State> {
  const panes = state.panes.map((pane) => ({
    ...pane,
    tabs: pane.tabs.map((t) => (t.id === source.tab.id ? rich : t)),
  })) as [PaneState, PaneState];

  const previewPane = panes[preview.pane];
  const previewIndex = previewPane.tabs.findIndex((t) => t.id === preview.tab.id);
  const tabs = previewPane.tabs.filter((t) => t.id !== preview.tab.id);
  const activeTabId =
    previewPane.activeTabId === preview.tab.id
      ? (tabs[Math.min(previewIndex, tabs.length - 1)]?.id ?? null)
      : previewPane.activeTabId;
  panes[preview.pane] = { tabs, activeTabId };

  // The rich tab's pane becomes the active one, with the rich tab active in it.
  panes[source.pane] = { ...panes[source.pane], activeTabId: rich.id };

  if (tabs.length === 0) {
    // Nothing is left beside the rich tab: back to a single pane.
    const single: [PaneState, PaneState] = [panes[source.pane], { tabs: [], activeTabId: null }];
    return { ...mirrorActivePane(single, 0), splitMode: "none" };
  }
  return mirrorActivePane(panes, source.pane);
}

/**
 * The layout after entering the preview mode: the code tab takes the rich
 * tab's place, and the other pane shows the preview of it.
 */
function layoutAfterEntering(
  state: State,
  rich: Located,
  code: Tab,
  preview: Tab,
  keepUnsavedTwins: boolean,
): Partial<State> {
  const richPane = rich.pane;
  const otherPane: PaneIndex = richPane === 0 ? 1 : 0;

  const panes = [...state.panes] as [PaneState, PaneState];
  panes[richPane] = {
    tabs: state.panes[richPane].tabs.map((t) => (t.id === rich.tab.id ? code : t)),
    activeTabId: code.id,
  };
  // The other pane keeps no other copy of the document: its rich or code tab goes.
  // Entering from a code tab keeps a copy with unsaved edits of its own, since the code tab does not hold them.
  const keeps = (t: Tab) => !isSameDocument(t, rich.tab) || (keepUnsavedTwins && t.isUnsaved);
  panes[otherPane] = {
    tabs: [...state.panes[otherPane].tabs.filter(keeps), preview],
    activeTabId: preview.id,
  };

  return {
    ...mirrorActivePane(panes, richPane),
    splitMode: state.splitMode === "none" ? "horizontal" : state.splitMode,
  };
}

/** The code tab and preview tab of the pair that contains the active tab, or null. */
export function findActivePreviewPair(state: State): PreviewPair | null {
  const active = activeTabOf(state);
  if (!active) return null;

  if (isPreviewTab(active)) {
    const source = findTabInPanes(state, (t) => t.id === active.previewSourceId);
    if (!source) return null;
    return { source: source.tab, sourcePane: source.pane, preview: active, previewPane: state.activePaneIndex };
  }

  if (!isCodeTab(active)) return null;
  const preview = findTabInPanes(state, (t) => isPreviewTab(t) && t.previewSourceId === active.id);
  if (!preview) return null;
  return { source: active, sourcePane: state.activePaneIndex, preview: preview.tab, previewPane: preview.pane };
}

function isMarkdownPath(path: string): boolean {
  return (MARKDOWN_EXTENSIONS as readonly string[]).includes(getExtension(path));
}

/**
 * The active tab can enter the preview mode: a Markdown document in the
 * rich-text editor (an untitled one too), or a Markdown code tab that has no
 * preview beside it yet.
 */
function canEnterPreview(state: State): boolean {
  const active = activeTabOf(state);
  if (!active || active.isCardMode === true || active.content.startsWith("__IMAGE__")) return false;
  if (isCodeTab(active)) return isMarkdownPath(active.path);
  return active.kind === undefined && (active.path === NEW_FILE || isMarkdownPath(active.path));
}

/** The active tab can enter the preview mode, or is part of an active preview pair. */
export function canToggleMarkdownPreview(state: State): boolean {
  return findActivePreviewPair(state) !== null || canEnterPreview(state);
}

/**
 * The state of the preview button: "active" when the active tab is part of a
 * preview pair, "can" when it can enter the preview mode, "none" otherwise.
 */
export function markdownPreviewStatus(state: State): "none" | "can" | "active" {
  if (findActivePreviewPair(state)) return "active";
  return canEnterPreview(state) ? "can" : "none";
}

async function reportError(message: string): Promise<void> {
  const { toast } = await import("sonner");
  toast.error(message);
}

/** Leaves the preview mode: the source's text goes back into a rich tab. */
async function leavePreview(pair: PreviewPair): Promise<void> {
  const { source } = pair;
  const text = liveCodeText(source.id) ?? source.content;

  // An untitled document has no file to save to: its text stays in the document, unsaved.
  if (source.isUnsaved && source.path !== NEW_FILE) {
    try {
      await saveCodeFile(source.path, text, source.textEncoding);
    } catch (err) {
      await reportError(err instanceof Error ? err.message : String(err));
      return;
    }
    // Pick up the mtime the save produced, so the rich tab does not look changed on disk.
    await useAppStore.getState().refreshTabMtime(source.path);
  }

  // The state may have moved on while the save was in flight.
  const state = useAppStore.getState();
  const current = findTabInPanes(state, (t) => t.id === source.id);
  const preview = findTabInPanes(state, (t) => t.id === pair.preview.id);
  if (!current || !preview || !isCodeTab(current.tab)) return;

  // A saved text was just written, so its rich tab starts out clean.
  const rich = richTabFromCode({ ...current.tab, content: text, isUnsaved: current.tab.path === NEW_FILE });
  useAppStore.setState(layoutAfterLeaving(state, current, preview, rich));
}

/** The fields a code tab takes from its text: read from disk, or built from the editor. */
type CodeFields = Pick<Tab, "content"> & Partial<Tab>;

/** A read-only preview tab that renders `source`, beside it. */
function previewOf(source: Tab): Tab {
  return {
    id: generateTabId(),
    path: source.path,
    title: source.title,
    content: "",
    isUnsaved: false,
    kind: "preview",
    previewSourceId: source.id,
  };
}

/**
 * The code view of an untitled document: its markdown as the editor holds it,
 * written as saving it would write it. There is no file, so it stays unsaved.
 */
function untitledCodeFields(rich: Tab): CodeFields {
  const html = useAppStore.getState().editor?.getHTML() ?? rich.content;
  return {
    content: composeMarkdownFile(htmlToMarkdown(html), rich.frontmatter),
    kind: "code",
    codeLanguage: "markdown",
    textEncoding: { encoding: "utf-8", bom: false },
    isUnsaved: true,
    twinKey: rich.twinKey,
  };
}

/** Enters the preview mode: the rich tab becomes its code tab, and a preview opens beside it. */
async function enterPreview(): Promise<void> {
  flushEditorContent();
  const active = activeTabOf(useAppStore.getState());
  if (!active) return;

  // A Markdown code tab is already the source: only its preview is added beside it.
  if (isCodeTab(active)) {
    const state = useAppStore.getState();
    const located = findTabInPanes(state, (t) => t.id === active.id);
    if (!located) return;
    useAppStore.setState(layoutAfterEntering(state, located, located.tab, previewOf(located.tab), true));
    return;
  }

  let fields: CodeFields;
  if (active.path === NEW_FILE) {
    fields = untitledCodeFields(active);
  } else {
    if (active.isUnsaved && !(await saveCurrentDocument())) return;
    try {
      fields = await loadCodeTabFields(active.path);
    } catch (err) {
      await reportError(codeOpenErrorMessage(err));
      return;
    }
  }

  // The state may have moved on while the file was read.
  const state = useAppStore.getState();
  const rich = findTabInPanes(state, (t) => t.id === active.id);
  if (!rich) return;

  const code: Tab = {
    id: generateTabId(),
    path: rich.tab.path,
    title: rich.tab.title,
    isUnsaved: false,
    lastKnownMtime: rich.tab.lastKnownMtime,
    ...fields,
  };
  useAppStore.setState(layoutAfterEntering(state, rich, code, previewOf(code), false));
}

/**
 * Enters or leaves the preview mode for the active tab. Does nothing when
 * canToggleMarkdownPreview is false.
 */
export async function toggleMarkdownPreview(): Promise<void> {
  const state = useAppStore.getState();
  if (switching || !canToggleMarkdownPreview(state)) return;

  switching = true;
  try {
    const pair = findActivePreviewPair(state);
    if (pair) await leavePreview(pair);
    else await enterPreview();
  } finally {
    switching = false;
  }
}
