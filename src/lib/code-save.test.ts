import { describe, it, expect, beforeEach, vi } from "vitest";
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { invoke } from "@tauri-apps/api/core";
import { save as saveDialog } from "@tauri-apps/plugin-dialog";
import { toast } from "sonner";
import { useAppStore, type Tab } from "@/stores/app-store";
import { noteDocumentSaved } from "@/lib/document-saved";
import { registerCodeView, type CodeViewHandle } from "@/lib/code-view-registry";
import { saveCurrentDocument, saveAllDocuments, saveDocumentAs } from "@/lib/tauri";
import { useAutoSave } from "@/hooks/useAutoSave";

vi.mock("@tauri-apps/api/core", () => ({ Channel: class {}, invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ save: vi.fn(), ask: vi.fn() }));
vi.mock("@/lib/document-saved", () => ({ noteDocumentSaved: vi.fn() }));
vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), warning: vi.fn(), success: vi.fn(), info: vi.fn() }),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const invokeCalls = (cmd: string) => vi.mocked(invoke).mock.calls.filter(([c]) => c === cmd);

function codeTab(overrides: Partial<Tab> = {}): Tab {
  return {
    id: "code-1",
    path: "/x/a.ini",
    title: "a",
    content: "k = *v*\r\n",
    isUnsaved: true,
    kind: "code",
    codeLanguage: "ini",
    textEncoding: { encoding: "windows-1252", bom: false },
    ...overrides,
  };
}

function showTabs(tabs: Tab[], activeId: string) {
  const s = useAppStore.getState();
  const active = tabs.find((t) => t.id === activeId)!;
  useAppStore.setState({
    panes: [{ tabs, activeTabId: activeId }, s.panes[1]],
    tabs,
    activeTabId: activeId,
    activePaneIndex: 0,
    currentFile: active.path,
    isUnsaved: active.isUnsaved,
    editor: null,
  });
}

function fakeHandle(text: string): CodeViewHandle {
  return {
    getText: () => text,
    undo: vi.fn(),
    redo: vi.fn(),
    openSearch: vi.fn(),
    gotoLine: vi.fn(),
    revealLine: vi.fn(),
    replaceText: vi.fn(),
    setReadOnly: vi.fn(),
  };
}

describe("saving code tabs", () => {
  let unregister: (() => void) | null = null;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(invoke).mockImplementation(async (cmd) => (cmd === "get_file_mtime" ? 1 : undefined));
    unregister?.();
    unregister = null;
    useAppStore.setState(useAppStore.getInitialState());
  });

  it("saveCurrentDocument writes raw text for a code tab", async () => {
    showTabs([codeTab()], "code-1");
    await expect(saveCurrentDocument()).resolves.toBe(true);
    expect(invokeCalls("write_text_file")).toEqual([
      ["write_text_file", { path: "/x/a.ini", text: "k = *v*\r\n", encoding: "windows-1252", bom: false }],
    ]);
    expect(invokeCalls("atomic_write_file")).toHaveLength(0);
    expect(noteDocumentSaved).not.toHaveBeenCalled();
    expect(useAppStore.getState().panes[0].tabs[0]!.isUnsaved).toBe(false);
  });

  it("prefers the live view text", async () => {
    showTabs([codeTab()], "code-1");
    unregister = registerCodeView(0, "code-1", fakeHandle("nuovo\n"));
    await saveCurrentDocument();
    expect(invokeCalls("write_text_file")[0]![1]).toMatchObject({ text: "nuovo\n" });
    expect(useAppStore.getState().panes[0].tabs[0]!.content).toBe("nuovo\n");
  });

  it("a UTF-8 code save notifies sync and history", async () => {
    showTabs([codeTab({ textEncoding: { encoding: "utf-8", bom: false } })], "code-1");
    await saveCurrentDocument();
    expect(noteDocumentSaved).toHaveBeenCalledWith("/x/a.ini", "k = *v*\r\n");
  });

  it("saveAllDocuments saves code tabs raw and TipTap tabs as markdown", async () => {
    const md: Tab = { id: "md-1", path: "/x/b.md", title: "b", content: "<p>ciao</p>", isUnsaved: true };
    showTabs([codeTab(), md], "md-1");
    await saveAllDocuments();
    expect(invokeCalls("write_text_file")).toHaveLength(1);
    expect(invokeCalls("atomic_write_file")).toHaveLength(1);
    expect(invokeCalls("atomic_write_file")[0]![1]).toMatchObject({ path: "/x/b.md" });
  });

  it("saveDocumentAs keeps the original extension", async () => {
    showTabs([codeTab({ path: "/x/run.bat", codeLanguage: "plain" })], "code-1");
    vi.mocked(saveDialog).mockResolvedValue("/y/run2.bat");
    await expect(saveDocumentAs()).resolves.toBe(true);
    const options = vi.mocked(saveDialog).mock.calls[0]![0]!;
    expect(options.defaultPath).toBe("run.bat");
    expect(options.filters?.[0]?.extensions).toEqual(["bat"]);
    const tab = useAppStore.getState().panes[0].tabs[0]!;
    expect(tab.path).toBe("/y/run2.bat");
    expect(tab.kind).toBe("code");
  });

  it("an unmappable character stops the save with a message", async () => {
    showTabs([codeTab()], "code-1");
    vi.mocked(invoke).mockImplementation(async (cmd) => {
      if (cmd === "write_text_file") throw "UNMAPPABLE_CHARACTER";
      return undefined;
    });
    await expect(saveCurrentDocument()).resolves.toBe(false);
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining("windows-1252"));
    expect(useAppStore.getState().panes[0].tabs[0]!.isUnsaved).toBe(true);
  });

  it("useAutoSave saves a code tab raw", async () => {
    showTabs([codeTab({ lastKnownMtime: undefined })], "code-1");
    function Harness() {
      useAutoSave(() => "x\n", 0);
      return null;
    }
    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(createElement(Harness)));
    await act(async () => {
      window.dispatchEvent(new Event("blur"));
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(invokeCalls("write_text_file")[0]![1]).toMatchObject({ path: "/x/a.ini", text: "x\n" });
    expect(invokeCalls("atomic_write_file")).toHaveLength(0);
    await act(async () => root.unmount());
  });
});
