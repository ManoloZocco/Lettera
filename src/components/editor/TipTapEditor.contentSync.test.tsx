import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TextSelection } from "@tiptap/pm/state";
import { useAppStore, type Tab, type PaneState } from "@/stores/app-store";
import { flushEditorContent } from "@/lib/editor-content-flush";
import { TipTapEditor } from "./TipTapEditor";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(async () => null), convertFileSrc: (p: string) => p }));
vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));

// The editor no longer serializes the document into the store on every
// keystroke: it marks the tab unsaved at once and writes the HTML when typing
// pauses, or right away when something needs it.

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function tab(id: string, path: string, content: string): Tab {
  return { id, path, content, title: id, isUnsaved: false };
}

function storeTab(paneIndex: 0 | 1, id: string): Tab {
  return useAppStore.getState().panes[paneIndex].tabs.find((t) => t.id === id)!;
}

describe("TipTapEditor deferred content sync", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  async function mount(panes: [PaneState, PaneState]) {
    useAppStore.setState({ panes, tabs: panes[0].tabs, activeTabId: panes[0].activeTabId, activePaneIndex: 0 });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root!.render(<TipTapEditor content={panes[0].tabs[0]!.content} paneIndex={0} />);
    });
    // TipTap's autofocus puts the cursor at the start on a 0 ms timer: let it land before typing.
    await act(async () => {
      await sleep(20);
    });
    return useAppStore.getState().editorsByPane[0] ?? useAppStore.getState().editor!;
  }

  async function type(text: string) {
    const editor = useAppStore.getState().editor!;
    await act(async () => {
      editor.view.dispatch(editor.view.state.tr.insertText(text, editor.state.doc.content.size - 1));
      await sleep(0);
    });
  }

  beforeEach(() => {
    useAppStore.setState(useAppStore.getInitialState());
  });

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
  });

  it("marks the tab unsaved at once and writes the HTML once typing pauses", async () => {
    const a = tab("a", "/doc/a.md", "<p>uno</p>");
    await mount([{ tabs: [a], activeTabId: "a" }, { tabs: [], activeTabId: null }]);

    await type(" due");
    expect(storeTab(0, "a").isUnsaved).toBe(true);
    expect(storeTab(0, "a").content).toBe("<p>uno</p>");

    await act(async () => {
      await sleep(400);
    });
    expect(storeTab(0, "a").content).toBe("<p>uno due</p>");
  });

  it("writes pending HTML on demand", async () => {
    const a = tab("a", "/doc/a.md", "<p>uno</p>");
    await mount([{ tabs: [a], activeTabId: "a" }, { tabs: [], activeTabId: null }]);

    await type(" tre");
    flushEditorContent();
    expect(storeTab(0, "a").content).toBe("<p>uno tre</p>");
  });

  it("mirrors every keystroke when the same file is open in the other pane", async () => {
    const a = tab("a", "/doc/a.md", "<p>uno</p>");
    const twin = tab("twin", "/doc/a.md", "<p>uno</p>");
    await mount([{ tabs: [a], activeTabId: "a" }, { tabs: [twin], activeTabId: "twin" }]);

    await type("!");
    expect(storeTab(0, "a").content).toBe("<p>uno!</p>");
    expect(storeTab(1, "twin").content).toBe("<p>uno!</p>");
  });

  it("hands the pending HTML to the tab being left on a tab switch", async () => {
    const a = tab("a", "/doc/a.md", "<p>uno</p>");
    const b = tab("b", "/doc/b.md", "<p>altro</p>");
    await mount([{ tabs: [a, b], activeTabId: "a" }, { tabs: [], activeTabId: null }]);

    await type(" quattro");
    await act(async () => {
      useAppStore.getState().switchTabInPane("b", 0);
      await sleep(0);
    });
    expect(storeTab(0, "a").content).toBe("<p>uno quattro</p>");
    expect(storeTab(0, "b").content).toBe("<p>altro</p>");
  });

  describe("with the same file in both panes", () => {
    async function mountBoth() {
      const a = tab("a", "/doc/a.md", "<p>uno</p>");
      const twin = tab("twin", "/doc/a.md", "<p>uno</p>");
      const panes: [PaneState, PaneState] = [{ tabs: [a], activeTabId: "a" }, { tabs: [twin], activeTabId: "twin" }];
      useAppStore.setState({ panes, tabs: panes[0].tabs, activeTabId: "a", activePaneIndex: 0, splitMode: "horizontal" });
      container = document.createElement("div");
      document.body.appendChild(container);
      root = createRoot(container);
      await act(async () => {
        root!.render(
          <>
            <TipTapEditor content="<p>uno</p>" paneIndex={0} />
            <TipTapEditor content="<p>uno</p>" paneIndex={1} />
          </>,
        );
      });
      await act(async () => {
        await sleep(20);
      });
      const { editorsByPane } = useAppStore.getState();
      return [editorsByPane[0]!, editorsByPane[1]!] as const;
    }

    function typeInto(editor: ReturnType<typeof useAppStore.getState>["editor"], text: string) {
      editor!.view.dispatch(editor!.view.state.tr.insertText(text, editor!.state.doc.content.size - 1));
    }

    it("the other pane catches up with keystrokes that land inside its sync pause", async () => {
      const [left, right] = await mountBoth();
      await act(async () => {
        for (const ch of " XYZ") typeInto(left, ch);
      });
      await act(async () => {
        await sleep(120);
      });
      expect(right.getHTML()).toBe("<p>uno XYZ</p>");
    });

    it("keeps the twin's last keystroke when the split closes right after it", async () => {
      const [left, right] = await mountBoth();
      await act(async () => {
        typeInto(right, " a");
        typeInto(right, "b");
        // Closing the split drops pane 1; its edits are already in pane 0's tab.
        useAppStore.setState((s) => ({ panes: [s.panes[0], { tabs: [], activeTabId: null }] }));
      });
      await act(async () => {
        await sleep(120);
      });
      expect(left.getHTML()).toBe("<p>uno ab</p>");
    });
  });

  // A freshly mounted editor already holds the text it was created with: it
  // must not parse it again, which put the cursor back at the start and wiped
  // what was typed meanwhile (launch with a restored tab, first open after
  // closing the last tab, the second pane of a split).
  describe("on the first open of a tab", () => {
    // As in a browser: the idle callback comes well after the 0 ms timer of
    // TipTap's autofocus, so a second parse would land after the test acts.
    const IDLE_MS = 60;
    beforeEach(() => {
      vi.stubGlobal("requestIdleCallback", (cb: () => void) => setTimeout(cb, IDLE_MS));
    });
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it("keeps a cursor placed right after mounting, and caches the parsed tab", async () => {
      const a = tab("a", "/doc/a.md", "<h1>Lunedì</h1><p>Il tram delle sette arrivò in ritardo.</p>");
      const editor = await mount([{ tabs: [a], activeTabId: "a" }, { tabs: [], activeTabId: null }]);
      await act(async () => {
        editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, 20)));
        await sleep(IDLE_MS * 2);
      });
      expect(editor.state.selection.from).toBe(20);
      expect(storeTab(0, "a").pmDocJson).toBeDefined();
    });

    it("keeps what is typed in the first moments, with its undo history", async () => {
      const a = tab("a", "/doc/a.md", "<p>uno</p>");
      const editor = await mount([{ tabs: [a], activeTabId: "a" }, { tabs: [], activeTabId: null }]);
      await type(" due");
      await act(async () => {
        await sleep(IDLE_MS * 2);
      });
      expect(editor.getText()).toBe("uno due");
      await act(async () => {
        editor.commands.undo();
      });
      expect(editor.getText()).toBe("uno");
    });
  });
});
