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
  it("mentre chiede conferma non dice di contattare il server; appena confermato sì", async () => {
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
    expect(statusText()).toBe("Contatto il server degli aggiornamenti…");
    expect(closeButton().disabled).toBe(true);

    await act(async () => save.resolve());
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
  });
});
