import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => {
  class Channel<T> {
    onmessage: (message: T) => void = () => {};
  }
  return { Channel, invoke: vi.fn() };
});
vi.mock("@tauri-apps/plugin-dialog", () => ({ ask: vi.fn() }));
vi.mock("@tauri-apps/plugin-process", () => ({ relaunch: vi.fn() }));

import { invoke } from "@tauri-apps/api/core";
import { ask } from "@tauri-apps/plugin-dialog";
import i18n from "@/i18n";
import { useAppStore, type Tab } from "@/stores/app-store";
import { UpdateBanner } from "./UpdateBanner";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const unsaved: Tab = { id: "a", path: "/a.md", title: "a", content: "<p>a</p>", isUnsaved: true };

let root: Root | null = null;
let container: HTMLDivElement | null = null;

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

async function renderBanner() {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(<UpdateBanner />));
}

const statusText = () => document.querySelector('[role="status"] p')?.textContent;
const closeButton = () => document.querySelector<HTMLButtonElement>('button[aria-label="Chiudi"]')!;
const updateButton = () =>
  [...document.querySelectorAll("button")].find((b) => b.textContent === "Aggiorna e riavvia");

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage("it");
  const initial = useAppStore.getInitialState();
  useAppStore.setState({
    panes: [{ tabs: [unsaved], activeTabId: unsaved.id }, initial.panes[1]],
    tabs: [unsaved],
    activeTabId: unsaved.id,
    activePaneIndex: 0,
    pendingUpdate: { version: "0.2.48" },
  });
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  useAppStore.setState(useAppStore.getInitialState());
});

describe("UpdateBanner", () => {
  it("mentre chiede conferma non dice di contattare il server; confermato, dice che salva", async () => {
    const answer = deferred<boolean>();
    vi.mocked(ask).mockReturnValue(answer.promise);
    const save = deferred<void>();
    vi.mocked(invoke).mockImplementation(async (cmd, args) => {
      if (cmd === "atomic_write_file" && (args as { path: string }).path === "/a.md") return save.promise;
      return cmd === "get_config_dir" ? "/config" : null;
    });
    await renderBanner();

    await act(async () => {
      updateButton()!.click();
      await vi.waitFor(() => expect(ask).toHaveBeenCalledOnce());
    });

    expect(statusText()).toBe("Lettera 0.2.48 è disponibile");
    expect(closeButton().disabled).toBe(false);

    await act(async () => {
      answer.resolve(true);
      await vi.waitFor(() =>
        expect(invoke).toHaveBeenCalledWith("atomic_write_file", expect.objectContaining({ path: "/a.md" })),
      );
    });

    // Saving the documents is already part of the update.
    expect(statusText()).toBe("Salvo i documenti…");
    expect(closeButton().disabled).toBe(true);

    // Let the flow end here rather than in the next test.
    await act(async () => {
      save.resolve();
      await vi.waitFor(() =>
        expect(invoke).toHaveBeenCalledWith("check_and_install_channel_update", expect.anything()),
      );
      await new Promise((r) => setTimeout(r, 0));
    });
  });

  it("nomina i documenti in Card Mode che l'aggiornamento non può salvare", async () => {
    const cards: Tab[] = [
      { id: "c1", path: "/x/Capitolo 1.md", title: "Capitolo 1", content: "", isUnsaved: true, isCardMode: true },
      { id: "c2", path: "/x/Note.md", title: "Note", content: "", isUnsaved: true, isCardMode: true },
    ];
    useAppStore.setState({
      panes: [{ tabs: cards, activeTabId: "c1" }, useAppStore.getInitialState().panes[1]],
      tabs: cards,
      activeTabId: "c1",
    });
    vi.mocked(ask).mockResolvedValue(true);
    vi.mocked(invoke).mockImplementation(async (cmd) => (cmd === "get_config_dir" ? "/config" : null));
    await renderBanner();

    // Inside act React holds the updates until the end: wait, then read the DOM.
    await act(async () => {
      updateButton()!.click();
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(statusText()).toBe("Aggiornamento rimandato");
    const message = document.querySelector('[role="status"] p + p')?.textContent;
    expect(message).toContain("«Capitolo 1.md» e «Note.md»");
    expect(ask).not.toHaveBeenCalled();
    expect(invoke).not.toHaveBeenCalledWith("check_and_install_channel_update", expect.anything());
  });

  /**
   * Unsaved documents whose writes fail with `causes[path]`, the update
   * confirmed: runs until the banner gives up, and returns its message.
   */
  async function updateWithFailedSaves(causes: Record<string, string>): Promise<string> {
    const docs: Tab[] = Object.keys(causes).map((path, i) => ({
      id: `d${i}`,
      path,
      title: `d${i}`,
      content: "<p>x</p>",
      isUnsaved: true,
    }));
    useAppStore.setState({
      panes: [{ tabs: docs, activeTabId: docs[0]!.id }, useAppStore.getInitialState().panes[1]],
      tabs: docs,
      activeTabId: docs[0]!.id,
    });
    vi.mocked(ask).mockResolvedValue(true);
    vi.mocked(invoke).mockImplementation(async (cmd, args) => {
      const cause = cmd === "atomic_write_file" ? causes[(args as { path: string }).path] : undefined;
      if (cause) throw cause;
      return cmd === "get_config_dir" ? "/config" : null;
    });
    await renderBanner();
    const last = docs[docs.length - 1]!.path;

    await act(async () => {
      updateButton()!.click();
      await vi.waitFor(() =>
        expect(invoke).toHaveBeenCalledWith("atomic_write_file", expect.objectContaining({ path: last })),
      );
      // From the last failed write to the banner it is promises only.
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(statusText()).toBe("Aggiornamento rimandato");
    expect(invoke).not.toHaveBeenCalledWith("check_and_install_channel_update", expect.anything());
    return document.querySelector('[role="status"] p + p')?.textContent ?? "";
  }

  it("nomina il documento in sola lettura che ferma l'aggiornamento", async () => {
    const message = await updateWithFailedSaves({ "/x/Capitolo.md": "READ_ONLY_FILE" });
    expect(message).toContain("«Capitolo.md», che è in sola lettura");
  });

  it("con più documenti in sola lettura il messaggio va al plurale", async () => {
    const message = await updateWithFailedSaves({
      "/x/Capitolo.md": "READ_ONLY_FILE",
      "/x/Note.md": "READ_ONLY_FILE",
    });
    expect(message).toContain("«Capitolo.md» e «Note.md», che sono in sola lettura");
  });

  it("con più documenti non salvati per altri motivi il messaggio va al plurale", async () => {
    const message = await updateWithFailedSaves({
      "/x/Capitolo.md": "Failed to rename: Input/output error",
      "/x/Note.md": "Failed to rename: Input/output error",
    });
    expect(message).toContain("«Capitolo.md» e «Note.md»: salvali a mano");
  });

  it("con cause diverse nomina tutti i documenti non salvati", async () => {
    const message = await updateWithFailedSaves({
      "/x/Capitolo.md": "READ_ONLY_FILE",
      "/x/Note.md": "Failed to rename /x/Note.md.1.0.tmp to /x/Note.md: Input/output error",
    });
    expect(message).toContain("«Capitolo.md», che è in sola lettura");
    expect(message).toContain("salvare «Note.md»");
  });

  it("un secondo clic mentre chiede conferma non avvia un altro aggiornamento", async () => {
    const answer = deferred<boolean>();
    vi.mocked(ask).mockReturnValue(answer.promise);
    vi.mocked(invoke).mockImplementation(async (cmd) => (cmd === "get_config_dir" ? "/config" : null));
    await renderBanner();

    await act(async () => {
      updateButton()!.click();
      await vi.waitFor(() => expect(ask).toHaveBeenCalledOnce());
    });
    await act(async () => {
      updateButton()?.click();
      answer.resolve(false);
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(ask).toHaveBeenCalledOnce();

    // Once that flow is over, the button starts an update again.
    await act(async () => {
      updateButton()!.click();
      await vi.waitFor(() => expect(ask).toHaveBeenCalledTimes(2));
    });
  });
});
