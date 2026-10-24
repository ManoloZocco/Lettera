import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAppStore, type Tab, type PaneState } from "@/stores/app-store";

// Typing writes the editor's HTML into the active tab on every keystroke. The
// pane must not hand that back down as a re-render of the whole rich-text
// editor: TipTapEditor reads its content once on mount and follows the store
// by itself afterwards.

let renderCount = 0;

vi.mock("./TipTapEditor", () => ({
  TipTapEditor: ({ paneIndex }: { paneIndex: 0 | 1 }) => {
    renderCount++;
    return <div data-testid={`tiptap-${paneIndex}`} />;
  },
}));

vi.mock("./CodeView", () => ({
  CodeView: ({ tabId }: { tabId: string }) => <div data-testid={`code-${tabId}`} />,
}));

const { EditorPane } = await import("./EditorPane");

const tab: Tab = {
  id: "tab-1",
  path: "/test/doc.md",
  content: "<p>one</p>",
  title: "Doc",
  isUnsaved: false,
};

describe("EditorPane", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  beforeEach(() => {
    renderCount = 0;
    useAppStore.setState(useAppStore.getInitialState());
    const pane: PaneState = { tabs: [tab], activeTabId: tab.id };
    useAppStore.setState({
      panes: [pane, { tabs: [], activeTabId: null }],
      tabs: pane.tabs,
      activeTabId: tab.id,
    });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
  });

  it("does not re-render the editor when the active tab's content changes", () => {
    act(() => root!.render(<EditorPane paneIndex={0} />));
    const afterMount = renderCount;

    act(() => {
      for (const word of ["two", "three", "four"]) {
        useAppStore.getState().updateActiveTabInPane(0, { content: `<p>${word}</p>`, isUnsaved: true });
      }
    });

    expect(renderCount).toBe(afterMount);
  });

  it("shows the code view, not the rich-text editor, for a code tab", async () => {
    const code: Tab = { id: "code-1", path: "/test/app.ini", content: "k=1\n", title: "app", isUnsaved: false, kind: "code", codeLanguage: "ini" };
    useAppStore.setState({ panes: [{ tabs: [code], activeTabId: code.id }, { tabs: [], activeTabId: null }], tabs: [code], activeTabId: code.id });
    await act(async () => root!.render(<EditorPane paneIndex={0} />));
    expect(container!.querySelector('[data-testid="code-code-1"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="tiptap-0"]')).toBeNull();
  });
});
