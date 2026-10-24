import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type CloseHandler = (event: { preventDefault(): void }) => Promise<void>;

const appWindow = vi.hoisted(() => ({
  handler: null as CloseHandler | null,
  destroy: vi.fn(async () => {}),
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({
    onCloseRequested: async (handler: CloseHandler) => {
      appWindow.handler = handler;
      return () => {};
    },
    destroy: appWindow.destroy,
  }),
}));
vi.mock("@tauri-apps/plugin-dialog", () => ({ ask: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({ Channel: class {}, invoke: vi.fn() }));
vi.mock("@/lib/document-saved", () => ({ noteDocumentSaved: vi.fn() }));
vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), warning: vi.fn(), success: vi.fn(), info: vi.fn() }),
}));

import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { invoke } from "@tauri-apps/api/core";
import { ask } from "@tauri-apps/plugin-dialog";
import { toast } from "sonner";
import "@/i18n";
import { useAppStore, type Tab } from "@/stores/app-store";
import { useCloseGuard } from "./useCloseGuard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const doc: Tab = { id: "md-1", path: "/x/b.md", title: "b", content: "<p>ciao</p>", isUnsaved: true };
const code: Tab = {
  id: "code-1",
  path: "/x/a.py",
  title: "a",
  content: "print(1)\n",
  isUnsaved: true,
  kind: "code",
  codeLanguage: "python",
  textEncoding: { encoding: "utf-8", bom: false },
};

let root: Root | null = null;
let editor: Editor | null = null;

function Harness() {
  useCloseGuard();
  return null;
}

/** Shows `tabs` in the left pane, with a TipTap editor mounted when `withEditor`. */
function showTabs(tabs: Tab[], activeId: string, withEditor: boolean) {
  const initial = useAppStore.getInitialState();
  const active = tabs.find((t) => t.id === activeId)!;
  editor = withEditor ? new Editor({ extensions: [StarterKit], content: active.content }) : null;
  useAppStore.setState({
    panes: [{ tabs, activeTabId: activeId }, initial.panes[1]],
    tabs,
    activeTabId: activeId,
    activePaneIndex: 0,
    currentFile: active.path,
    isUnsaved: active.isUnsaved,
    editor: editor as never,
    editorsByPane: [editor as never, null],
  });
}

async function mountGuard() {
  root = createRoot(document.createElement("div"));
  // The effect that registers the handler runs when the first act ends.
  await act(async () => root!.render(<Harness />));
  await act(async () => {
    await vi.waitFor(() => expect(appWindow.handler).not.toBeNull());
  });
}

async function requestClose() {
  await act(async () => {
    await appWindow.handler!({ preventDefault: vi.fn() });
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  appWindow.handler = null;
  vi.mocked(invoke).mockImplementation(async (cmd) => (cmd === "get_config_dir" ? "/config" : undefined));
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  editor?.destroy();
  editor = null;
  useAppStore.setState(useAppStore.getInitialState());
});

describe("useCloseGuard", () => {
  it("«Salva e chiudi» chiude la finestra quando i salvataggi riescono", async () => {
    showTabs([doc], doc.id, true);
    vi.mocked(ask).mockResolvedValue(true);
    await mountGuard();

    await requestClose();

    expect(invoke).toHaveBeenCalledWith("atomic_write_file", expect.objectContaining({ path: "/x/b.md" }));
    expect(appWindow.destroy).toHaveBeenCalledOnce();
  });

  it("«Salva e chiudi» con un documento in sola lettura lascia la finestra aperta e dice perché", async () => {
    showTabs([doc], doc.id, true);
    vi.mocked(ask).mockResolvedValue(true);
    vi.mocked(invoke).mockImplementation(async (cmd, args) => {
      if (cmd === "atomic_write_file" && (args as { path: string }).path === "/x/b.md") throw "READ_ONLY_FILE";
      return cmd === "get_config_dir" ? "/config" : undefined;
    });
    await mountGuard();

    await requestClose();

    // Closing now would throw the edits away: they exist nowhere else.
    expect(appWindow.destroy).not.toHaveBeenCalled();
    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/«b\.md».*sola lettura/), expect.anything()),
    );
  });

  it("con una scheda codice attiva chiede prima di chiudere", async () => {
    // The code view has no TipTap editor: the store's `editor` is null.
    showTabs([doc, code], code.id, false);
    vi.mocked(ask).mockResolvedValue(false);
    await mountGuard();

    await requestClose();

    expect(ask).toHaveBeenCalledOnce();
    expect(appWindow.destroy).toHaveBeenCalledOnce();
  });

  it("senza modifiche in sospeso chiude senza chiedere", async () => {
    showTabs([{ ...doc, isUnsaved: false }], doc.id, true);
    await mountGuard();

    await requestClose();

    expect(ask).not.toHaveBeenCalled();
    expect(appWindow.destroy).toHaveBeenCalledOnce();
  });
});
