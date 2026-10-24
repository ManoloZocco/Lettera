import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";

const readFile = vi.fn();
const getFileMtime = vi.fn();
vi.mock("@/lib/tauri", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/tauri")>()),
  readFile: (...args: unknown[]) => readFile(...args),
  getFileMtime: (...args: unknown[]) => getFileMtime(...args),
}));

import { useAppStore } from "./app-store";

const PATH = "/tmp/stampa-stress.md";

/**
 * A live editor wired like TipTapEditor: any update it emits marks the
 * active tab as edited, which is what arms the auto-save.
 */
function mountEditor() {
  return new Editor({
    extensions: [StarterKit],
    content: "<p>vecchio</p>",
    onUpdate: ({ editor }) => {
      useAppStore.getState().updateActiveTabInPane(
        0,
        { content: editor.getHTML(), isUnsaved: true },
        { syncMatchingPath: true },
      );
    },
  });
}

describe("reloadTabFromDisk", () => {
  let editor: Editor;

  beforeEach(() => {
    readFile.mockReset();
    getFileMtime.mockReset();
    const tab = {
      id: "tab-1",
      path: PATH,
      content: "<p>vecchio</p>",
      title: "stampa-stress",
      isUnsaved: false,
      lastKnownMtime: 1000,
    };
    editor = mountEditor();
    useAppStore.setState({
      panes: [
        { tabs: [tab], activeTabId: tab.id },
        { tabs: [], activeTabId: null },
      ] as never,
      tabs: [tab] as never,
      activeTabId: tab.id,
      activePaneIndex: 0,
      isUnsaved: false,
      editorsByPane: [editor, null] as never,
      editor: editor as never,
    } as never);
  });

  afterEach(() => editor.destroy());

  it("leaves a clean tab clean after loading the external version", async () => {
    readFile.mockResolvedValue("## 3. Elenchi\n\n7. sette\n8. otto\n");
    getFileMtime.mockResolvedValue(2000);

    await useAppStore.getState().reloadTabFromDisk(PATH);

    // The editor shows the new text…
    expect(editor.getText()).toContain("sette");
    // …but nothing marks the tab as edited, so auto-save won't rewrite the file.
    const state = useAppStore.getState();
    const tab = state.panes[0].tabs[0];
    expect(tab?.isUnsaved).toBe(false);
    expect(state.isUnsaved).toBe(false);
    expect(tab?.lastKnownMtime).toBe(2000);
  });
});
