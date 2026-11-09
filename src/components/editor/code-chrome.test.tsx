import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAppStore, type Tab } from "@/stores/app-store";
import { useCursorStore } from "@/stores/cursor-store";
import { registerCodeView, type CodeViewHandle } from "@/lib/code-view-registry";

vi.mock("./TipTapEditor", () => ({ TipTapEditor: () => <div data-testid="tiptap" /> }));
vi.mock("./CodeView", () => ({ CodeView: () => <div data-testid="code-view" /> }));
vi.mock("./PaneTabBar", () => ({ PaneTabBar: () => null }));
vi.mock("./StatusBar", () => ({ StatusBar: () => <div data-testid="status-bar" /> }));

const { CodeStatusBar } = await import("./CodeStatusBar");
const { SplitContainer } = await import("./SplitContainer");
const { computeMenuAvailability, dispatchMenuCommand } = await import("@/lib/menu-bridge");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const codeTab: Tab = {
  id: "code-1",
  path: "/x/tool.py",
  title: "tool",
  content: "print(1)\n",
  isUnsaved: true,
  kind: "code",
  codeLanguage: "python",
  textEncoding: { encoding: "utf-8", bom: false },
};
const mdTab: Tab = { id: "md-1", path: "/x/a.md", title: "a", content: "<p>a</p>", isUnsaved: false };

function show(pane0: Tab[], active0: string | null, pane1: Tab[] = [], active1: string | null = null, activePaneIndex: 0 | 1 = 0) {
  const panes = [{ tabs: pane0, activeTabId: active0 }, { tabs: pane1, activeTabId: active1 }] as const;
  const active = panes[activePaneIndex];
  const activeTab = active.tabs.find((t) => t.id === active.activeTabId);
  useAppStore.setState({
    panes: [panes[0], panes[1]],
    tabs: active.tabs,
    activeTabId: active.activeTabId,
    activePaneIndex,
    splitMode: pane1.length ? "vertical" : "none",
    currentFile: activeTab?.path ?? null,
    isUnsaved: activeTab?.isUnsaved ?? false,
  });
}

function handle(): CodeViewHandle {
  return {
    getText: () => "",
    undo: vi.fn(),
    redo: vi.fn(),
    openSearch: vi.fn(),
    gotoLine: vi.fn(),
    revealLine: vi.fn(),
    replaceText: vi.fn(),
    setReadOnly: vi.fn(),
  };
}

describe("code tab chrome", () => {
  let root: Root;
  let container: HTMLDivElement;
  const cleanups: Array<() => void> = [];

  beforeEach(() => {
    useAppStore.setState(useAppStore.getInitialState());
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    cleanups.splice(0).forEach((fn) => fn());
  });

  it("CodeStatusBar shows language and cursor position, no encoding for UTF-8", () => {
    show([codeTab], codeTab.id);
    useCursorStore.getState().setPaneCursorPosition(0, { line: 4, col: 7 });
    act(() => root.render(<CodeStatusBar paneIndex={0} />));
    expect(container.textContent).toContain("Python");
    expect(container.textContent).toMatch(/4.*7/);
    expect(container.textContent).not.toContain("UTF");
  });

  it("CodeStatusBar names a non-UTF-8 encoding", () => {
    show([{ ...codeTab, textEncoding: { encoding: "windows-1252", bom: false } }], codeTab.id);
    act(() => root.render(<CodeStatusBar paneIndex={0} />));
    expect(container.textContent).toContain("Windows-1252");
  });

  it("SplitContainer shows the code status bar for a code tab", () => {
    show([codeTab], codeTab.id);
    act(() => root.render(<SplitContainer />));
    expect(container.textContent).toContain("Python");
    expect(container.querySelector('[data-testid="status-bar"]')).toBeNull();
  });

  it("menu availability for a dirty code tab", () => {
    show([codeTab], codeTab.id);
    useAppStore.setState({ editor: null });
    const a = computeMenuAvailability();
    expect(a.canSave).toBe(true);
    expect(a.canSaveAs).toBe(true);
    expect(a.canTextEdit).toBe(false);
    expect(a.canToggleCardMode).toBe(false);
    expect(a.canUseWritingModes).toBe(false);
    expect(a.canCodeEdit).toBe(true);
  });

  it("menu availability for a Markdown tab with an editor keeps code-edit items on", () => {
    show([mdTab], mdTab.id);
    useAppStore.setState({ editor: {} as never });
    const a = computeMenuAvailability();
    expect(a.canTextEdit).toBe(true);
    expect(a.canCodeEdit).toBe(true);
    expect(a.canToggleCardMode).toBe(true);
  });

  it("edit.undo / edit.redo go to the code view of the active pane", async () => {
    show([mdTab], mdTab.id, [codeTab], codeTab.id, 1);
    const chain = vi.fn();
    useAppStore.setState({ editor: { chain } as never });
    const h = handle();
    cleanups.push(registerCodeView(1, codeTab.id, h));
    await dispatchMenuCommand("edit.undo");
    await dispatchMenuCommand("edit.redo");
    expect(h.undo).toHaveBeenCalledTimes(1);
    expect(h.redo).toHaveBeenCalledTimes(1);
    expect(chain).not.toHaveBeenCalled();
  });

  it("menu availability enables the Markdown preview for a Markdown tab only", () => {
    show([mdTab], mdTab.id);
    useAppStore.setState({ editor: {} as never });
    expect(computeMenuAvailability().canToggleMarkdownPreview).toBe(true);

    show([codeTab], codeTab.id);
    useAppStore.setState({ editor: null });
    expect(computeMenuAvailability().canToggleMarkdownPreview).toBe(false);
  });

  it("edit.find reaches the code view through the find request", async () => {
    show([codeTab], codeTab.id);
    await dispatchMenuCommand("edit.find");
    expect(useAppStore.getState().findRequest).not.toBeNull();
  });
});
