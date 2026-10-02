import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({ Channel: class {}, invoke: vi.fn(() => Promise.resolve([])) }));

import "@/i18n";
import { defaultAmbientMix } from "@/lib/ambient-mix";
import { useAppStore } from "@/stores/app-store";
import { AmbientPanelButton } from "./AmbientPanelButton";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let container: HTMLDivElement;
const trigger = () => container.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]')!;
const panel = () => document.querySelector('[role="dialog"][aria-label="Suoni ambientali"]');

beforeEach(async () => {
  useAppStore.getState().loadSettings({ ambientMix: defaultAmbientMix(), ambientPlaying: false, ambientMixes: [] });
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  await act(async () => root.render(<AmbientPanelButton />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("AmbientPanelButton", () => {
  it("opens the mixer in a dialog and moves the focus into it", async () => {
    await act(async () => trigger().click());
    expect(trigger().getAttribute("aria-expanded")).toBe("true");
    expect(panel()).not.toBeNull();
    expect(panel()!.contains(document.activeElement)).toBe(true);
  });

  it("closes on Escape and gives the focus back to the button", async () => {
    await act(async () => trigger().click());
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    await act(async () => new Promise((r) => setTimeout(r, 300)));
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(trigger());
  });

  it("closes on a click outside", async () => {
    await act(async () => trigger().click());
    await act(async () => {
      document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    });
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
  });

  it("shows how many sounds are playing", async () => {
    expect(trigger().getAttribute("aria-label")).toBe("Suoni ambientali");
    await act(async () => {
      useAppStore.getState().setAmbientChannel("rain", { on: true });
      useAppStore.getState().setAmbientChannel("noise", { on: true });
      useAppStore.getState().setAmbientPlaying(true);
    });
    expect(trigger().getAttribute("aria-label")).toBe("Suoni ambientali, 2 suoni attivi");
    expect(trigger().textContent).toContain("2");
    await act(async () => useAppStore.getState().setAmbientPlaying(false));
    expect(trigger().getAttribute("aria-label")).toBe("Suoni ambientali");
  });

  it("says one sound in the singular", async () => {
    await act(async () => {
      useAppStore.getState().setAmbientChannel("waves", { on: true });
      useAppStore.getState().setAmbientPlaying(true);
    });
    expect(trigger().getAttribute("aria-label")).toBe("Suoni ambientali, 1 suono attivo");
  });

  it("leaves the focus where it is when the window is resized", async () => {
    await act(async () => trigger().click());
    const volume = panel()!.querySelector<HTMLInputElement>('input[aria-label="Volume generale"]')!;
    volume.focus();
    await act(async () => window.dispatchEvent(new Event("resize")));
    expect(document.activeElement).toBe(volume);
  });

  it("keeps the panel on screen when the button is near the left edge", async () => {
    vi.spyOn(trigger(), "getBoundingClientRect").mockReturnValue({
      top: 700, bottom: 720, left: 20, right: 80, width: 60, height: 20, x: 20, y: 700, toJSON: () => ({}),
    } as DOMRect);
    await act(async () => trigger().click());
    const right = parseFloat((panel() as HTMLElement).style.right);
    expect(window.innerWidth - right - 320).toBeGreaterThanOrEqual(8);
  });
});
