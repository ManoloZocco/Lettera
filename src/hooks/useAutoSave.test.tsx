import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAppStore, type Tab } from "@/stores/app-store";
import { useAutoSave } from "./useAutoSave";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const saveDocumentHtml = vi.fn(async () => {});
vi.mock("@/lib/tauri", () => ({
  saveDocumentHtml: (...args: unknown[]) => saveDocumentHtml(...(args as [])),
  saveCodeFile: vi.fn(async () => {}),
  reportSaveError: vi.fn(async () => {}),
  getFileMtime: vi.fn(async () => null),
}));

const tab = (id: string): Tab => ({ id, path: "/notes/chapter.md", title: "chapter", content: "", isUnsaved: true });

describe("useAutoSave with the same document in both panes", () => {
  let root: Root | null = null;
  afterEach(() => {
    act(() => root?.unmount());
    saveDocumentHtml.mockClear();
  });

  /** Mounts the autosave of `paneIndex`, whose editor holds `html`, and returns its `save`. */
  function mount(paneIndex: 0 | 1, html: string) {
    const handle: { save?: () => Promise<void> } = {};
    function Probe() {
      const { save } = useAutoSave(() => html, paneIndex);
      useEffect(() => {
        handle.save = save;
      }, [save]);
      return null;
    }
    const container = createRoot(document.createElement("div"));
    root = container;
    act(() => container.render(<Probe />));
    return () => handle.save!();
  }

  it("leaves the save to the pane being written in", async () => {
    useAppStore.setState({
      panes: [
        { tabs: [tab("left")], activeTabId: "left" },
        { tabs: [tab("right")], activeTabId: "right" },
      ],
      activePaneIndex: 1,
    });

    const saveLeft = mount(0, "<p>On the</p>");
    await act(saveLeft);
    expect(saveDocumentHtml).not.toHaveBeenCalled();

    act(() => root?.unmount());
    const saveRight = mount(1, "<p>On the </p>");
    await act(saveRight);
    expect(saveDocumentHtml).toHaveBeenCalledWith("/notes/chapter.md", "<p>On the </p>", undefined);
  });
});
