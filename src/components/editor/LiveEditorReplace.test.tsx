import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(async (cmd: string) => {
    if (cmd === "read_file") return "Testo cambiato da un'altra app.\n";
    if (cmd === "get_file_mtime") return 2_000;
    return null;
  }),
  convertFileSrc: (p: string) => p,
}));
vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));
vi.mock("@/lib/debug/debug-bridge", () => ({ initDebugBridge: vi.fn(), sendPerformanceReport: vi.fn() }));

import { useAppStore, type PaneState, type Tab } from "@/stores/app-store";
import { applyRestoredVersion } from "@/lib/history-store";
import { TipTapEditor } from "./TipTapEditor";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Content that changes from outside the editor (a file changed by another app,
// a restored version) has to reach the editor the user is looking at: the
// editor only reloads on a tab switch, so it must be pushed into it.

const PATH = "/doc/a.md";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("contenuto sostituito da fuori dell'editor", () => {
  beforeAll(() => {
    Range.prototype.getClientRects ??= () => [] as unknown as DOMRectList;
    Range.prototype.getBoundingClientRect ??= () => new DOMRect();
  });

  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  beforeEach(async () => {
    useAppStore.setState(useAppStore.getInitialState());
    const a: Tab = { id: "a", path: PATH, title: "a", content: "<p>Testo vecchio.</p>", isUnsaved: false };
    const panes: [PaneState, PaneState] = [{ tabs: [a], activeTabId: "a" }, { tabs: [], activeTabId: null }];
    useAppStore.setState({ panes, tabs: [a], activeTabId: "a", activePaneIndex: 0, currentFile: PATH });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root!.render(<TipTapEditor content={a.content} paneIndex={0} />);
    });
    await act(async () => {
      await sleep(20);
    });
  });

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
  });

  const shown = () => useAppStore.getState().editorsByPane[0]!.getHTML();

  it("ricaricare il file dal disco aggiorna il testo che si vede", async () => {
    expect(shown()).toContain("Testo vecchio.");
    await act(async () => {
      await useAppStore.getState().reloadTabFromDisk(PATH);
    });
    expect(shown()).toContain("Testo cambiato da un'altra app.");
  });

  it("ripristinare una versione aggiorna il testo che si vede e il frontmatter", async () => {
    await act(async () => {
      await applyRestoredVersion(PATH, "---\ntitle: Prova\n---\n\nTesto ripristinato.\n");
    });
    expect(shown()).toContain("Testo ripristinato.");
    const tab = useAppStore.getState().panes[0].tabs[0]!;
    expect(tab.frontmatter).toBe("---\ntitle: Prova\n---");
    expect(tab.isUnsaved).toBe(true);
  });
});
