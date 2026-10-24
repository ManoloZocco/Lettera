import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(async () => null) }));
vi.mock("@tauri-apps/api/app", () => ({ getVersion: vi.fn(async () => "0.2.48") }));

import { invoke } from "@tauri-apps/api/core";
import { useAppStore } from "@/stores/app-store";
import { WhatsNewDialog } from "./WhatsNewDialog";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ALL_RELEASES_URL = "https://github.com/ManoloZocco/lettera-releases/releases";

describe("WhatsNewDialog", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
    useAppStore.getState().setWhatsNewOpen(false);
  });

  it("«Vedi tutte le release» si apre nel browser di sistema", async () => {
    useAppStore.getState().setWhatsNewOpen(true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root!.render(<WhatsNewDialog />));

    const link = document.querySelector<HTMLAnchorElement>(`a[href="${ALL_RELEASES_URL}"]`);
    expect(link).not.toBeNull();
    // A target="_blank" link does nothing in the webview: no handler opens a
    // new window, so the app must hand the address to the system.
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    await act(async () => {
      link!.dispatchEvent(click);
    });

    expect(click.defaultPrevented).toBe(true);
    expect(invoke).toHaveBeenCalledWith("open_external_url", { url: ALL_RELEASES_URL });
  });
});
