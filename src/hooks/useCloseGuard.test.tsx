import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type CloseEvent = { preventDefault(): void };
type CloseHandler = (event: CloseEvent) => Promise<void>;

/**
 * The window as Tauri's onCloseRequested drives it: the handler runs, then
 * the window is destroyed unless the handler called preventDefault().
 */
const appWindow = vi.hoisted(() => ({
  handler: null as CloseHandler | null,
  destroy: vi.fn(async () => {}),
  hide: vi.fn(async () => {}),
  async requestClose() {
    let prevented = false;
    await appWindow.handler!({ preventDefault: () => (prevented = true) });
    if (!prevented) await appWindow.destroy();
  },
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({
    onCloseRequested: async (handler: CloseHandler) => {
      appWindow.handler = handler;
      return () => {};
    },
    destroy: appWindow.destroy,
    hide: appWindow.hide,
  }),
}));
// The platform the guard runs on: on a Mac closing the window keeps the app.
const platform = vi.hoisted(() => ({ value: "linux" as string }));
vi.mock("@/lib/platform", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/platform")>()),
  getDesktopPlatform: async () => platform.value,
}));
vi.mock("@/lib/reload-page", () => ({ reloadPage: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ message: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({ Channel: class {}, invoke: vi.fn() }));
vi.mock("@/lib/document-saved", () => ({ noteDocumentSaved: vi.fn() }));
vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), warning: vi.fn(), success: vi.fn(), info: vi.fn() }),
}));

import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { invoke } from "@tauri-apps/api/core";
import { message } from "@tauri-apps/plugin-dialog";
import { toast } from "sonner";
import { reloadPage } from "@/lib/reload-page";
import "@/i18n";
import { NEW_FILE } from "@/lib/path-utils";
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
  textEncoding: { encoding: "windows-1252", bom: false },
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

/** The user's answer to the close dialog: one of its buttons, or what the system reports. */
function answer(choice: "yes" | "no" | "cancel" | string) {
  vi.mocked(message).mockImplementation(async (_text, options) => {
    const buttons = (options as { buttons?: Record<string, string> } | undefined)?.buttons ?? {};
    return buttons[choice] ?? choice;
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
    await appWindow.requestClose();
  });
}

const toastTexts = () => vi.mocked(toast.error).mock.calls.map(([text]) => String(text));

beforeEach(() => {
  vi.clearAllMocks();
  platform.value = "linux";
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
    answer("yes");
    await mountGuard();

    await requestClose();

    expect(invoke).toHaveBeenCalledWith("atomic_write_file", expect.objectContaining({ path: "/x/b.md" }));
    expect(appWindow.destroy).toHaveBeenCalledOnce();
  });

  it("«Salva e chiudi» con un documento in sola lettura lascia la finestra aperta e dice perché", async () => {
    showTabs([doc], doc.id, true);
    answer("yes");
    vi.mocked(invoke).mockImplementation(async (cmd, args) => {
      if (cmd === "atomic_write_file" && (args as { path: string }).path === "/x/b.md") throw "READ_ONLY_FILE";
      return cmd === "get_config_dir" ? "/config" : undefined;
    });
    await mountGuard();

    await requestClose();

    // Closing now would throw the edits away: they exist nowhere else.
    expect(appWindow.destroy).not.toHaveBeenCalled();
    expect(toastTexts()).toEqual([expect.stringMatching(/«b\.md».*sola lettura/)]);
  });

  it("ogni file che non si salva lo dice, anche una scheda codice", async () => {
    showTabs([doc, code], code.id, false);
    answer("yes");
    vi.mocked(invoke).mockImplementation(async (cmd) => {
      if (cmd === "atomic_write_file") throw "READ_ONLY_FILE";
      if (cmd === "write_text_file") throw "UNMAPPABLE_CHARACTER";
      return cmd === "get_config_dir" ? "/config" : undefined;
    });
    await mountGuard();

    await requestClose();

    expect(appWindow.destroy).not.toHaveBeenCalled();
    expect(toastTexts()).toEqual([
      expect.stringMatching(/«b\.md».*sola lettura/),
      expect.stringMatching(/«a\.py».*windows-1252/),
    ]);
  });

  it("un foglio senza titolo non salvato tiene aperta la finestra e lo dice, una volta sola", async () => {
    showTabs([{ ...doc, id: "nuovo", path: NEW_FILE }], "nuovo", true);
    answer("yes");
    await mountGuard();

    await requestClose();
    await requestClose();

    expect(appWindow.destroy).not.toHaveBeenCalled();
    expect(toastTexts()[0]).toContain("senza titolo");
    // The second attempt replaces the message instead of stacking another.
    const [first, second] = vi.mocked(toast.error).mock.calls;
    expect(first![1]).toMatchObject({ id: expect.any(String) });
    expect(second![1]).toEqual(first![1]);
  });

  it("un documento in Card Mode resta da salvare anche se lo stesso file è aperto nell'editor", async () => {
    const card: Tab = { ...doc, id: "card", path: "/x/Capitolo.md", isCardMode: true };
    const sameFile: Tab = { ...doc, id: "testo", path: "/x/Capitolo.md" };
    editor = new Editor({ extensions: [StarterKit], content: sameFile.content });
    useAppStore.setState({
      panes: [
        { tabs: [card], activeTabId: card.id },
        { tabs: [sameFile], activeTabId: sameFile.id },
      ],
      tabs: [card],
      activeTabId: card.id,
      activePaneIndex: 0,
      currentFile: card.path,
      isUnsaved: true,
      editor: null,
      editorsByPane: [null, editor as never],
    });
    answer("yes");
    await mountGuard();

    await requestClose();

    // Saving the editor's copy marks the Card Mode tab saved too, but its cards were not written.
    expect(appWindow.destroy).not.toHaveBeenCalled();
    expect(toastTexts()).toEqual([expect.stringContaining("«Capitolo.md»")]);
  });

  it("un documento in Card Mode non salvato tiene aperta la finestra e lo nomina", async () => {
    showTabs([{ ...doc, path: "/x/Capitolo.md", isCardMode: true }], doc.id, false);
    answer("yes");
    await mountGuard();

    await requestClose();

    expect(appWindow.destroy).not.toHaveBeenCalled();
    expect(toastTexts()).toEqual([expect.stringContaining("«Capitolo.md»")]);
  });

  it("con una scheda codice attiva chiede prima di chiudere", async () => {
    // The code view has no TipTap editor: the store's `editor` is null.
    showTabs([doc, code], code.id, false);
    answer("no");
    await mountGuard();

    await requestClose();

    expect(message).toHaveBeenCalledOnce();
    expect(appWindow.destroy).toHaveBeenCalledOnce();
  });

  it.each(["cancel", "Cancel"])("con «Annulla» o Esc (%s) la finestra resta aperta e niente cambia", async (choice) => {
    showTabs([doc], doc.id, true);
    answer(choice);
    await mountGuard();

    await requestClose();

    expect(appWindow.destroy).not.toHaveBeenCalled();
    expect(invoke).not.toHaveBeenCalledWith("atomic_write_file", expect.anything());
  });

  it("senza modifiche in sospeso chiude senza chiedere", async () => {
    showTabs([{ ...doc, isUnsaved: false }], doc.id, true);
    await mountGuard();

    await requestClose();

    expect(message).not.toHaveBeenCalled();
    expect(appWindow.destroy).toHaveBeenCalledOnce();
  });
});

describe("useCloseGuard on a Mac", () => {
  beforeEach(() => {
    platform.value = "macos";
  });

  // As in the other Mac apps, closing the window leaves Lettera in the Dock:
  // the page starts over out of sight, so a click on the icon shows a window
  // that is ready at once, in the state a new launch would give.
  it("hides the window and starts the page over, without closing the app", async () => {
    showTabs([{ ...doc, isUnsaved: false }], doc.id, true);
    await mountGuard();

    await requestClose();

    expect(appWindow.destroy).not.toHaveBeenCalled();
    expect(appWindow.hide).toHaveBeenCalledOnce();
    expect(reloadPage).toHaveBeenCalledOnce();
  });

  it("does the same after the changes are discarded, which the new page does not keep", async () => {
    showTabs([doc], doc.id, true);
    answer("no");
    await mountGuard();

    await requestClose();

    expect(appWindow.destroy).not.toHaveBeenCalled();
    expect(appWindow.hide).toHaveBeenCalledOnce();
    expect(reloadPage).toHaveBeenCalledOnce();
  });

  it("leaves the window as it is when the user cancels", async () => {
    showTabs([doc], doc.id, true);
    answer("cancel");
    await mountGuard();

    await requestClose();

    expect(appWindow.hide).not.toHaveBeenCalled();
    expect(reloadPage).not.toHaveBeenCalled();
  });
});
