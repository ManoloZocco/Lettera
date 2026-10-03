import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({ Channel: class {}, invoke: vi.fn() }));
const toast = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({ toast }));

import "@/i18n";
import { defaultAmbientMix } from "@/lib/ambient-mix";
import { useAppStore } from "@/stores/app-store";
import { axeViolations } from "@/test/axe";
import { SavedMixesList } from "./SavedMixesList";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let container: HTMLDivElement;
const settings = () => useAppStore.getState().settings;
const names = () => settings().ambientMixes.map((m) => m.name);
const buttonIn = (row: string, label: string) =>
  [...container.querySelectorAll<HTMLButtonElement>(`[data-mix-name="${row}"] button`)].find((b) =>
    b.textContent?.includes(label),
  )!;
const type = (input: HTMLInputElement, value: string) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
};
const key = (el: Element, k: string) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));

beforeEach(async () => {
  toast.mockReset();
  useAppStore.getState().loadSettings({ ambientMix: defaultAmbientMix(), ambientMixes: [], ambientPlaying: false });
  useAppStore.getState().setAmbientChannel("rain", { on: true });
  useAppStore.getState().saveAmbientMix("Sera");
  useAppStore.getState().setAmbientChannel("cafe", { on: true });
  useAppStore.getState().saveAmbientMix("Biblioteca");
  useAppStore.getState().setAmbientChannel("rain", { on: false });
  useAppStore.getState().setAmbientChannel("cafe", { on: false });
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  await act(async () => root.render(<SavedMixesList />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("SavedMixesList", () => {
  it("recalls a mix", async () => {
    await act(async () => buttonIn("Sera", "Richiama").click());
    expect(settings().ambientMix.rain.on).toBe(true);
    expect(settings().ambientPlaying).toBe(true);
  });

  it("renames with Enter, and Escape gives up", async () => {
    await act(async () => buttonIn("Sera", "Rinomina").click());
    const input = container.querySelector<HTMLInputElement>('input[aria-label="Nuovo nome per Sera"]')!;
    await act(async () => type(input, "Tramonto"));
    await act(async () => key(input, "Enter"));
    expect(names()).toEqual(["Tramonto", "Biblioteca"]);

    await act(async () => buttonIn("Biblioteca", "Rinomina").click());
    const again = container.querySelector<HTMLInputElement>('input[aria-label="Nuovo nome per Biblioteca"]')!;
    await act(async () => type(again, "Altro"));
    await act(async () => key(again, "Escape"));
    expect(names()).toEqual(["Tramonto", "Biblioteca"]);
    expect(container.querySelector("input")).toBeNull();
  });

  it("starts renaming with F2 on the row", async () => {
    await act(async () => key(container.querySelector('[data-mix-name="Sera"]')!, "F2"));
    expect(container.querySelector('input[aria-label="Nuovo nome per Sera"]')).not.toBeNull();
  });

  it("refuses another mix's name", async () => {
    await act(async () => buttonIn("Sera", "Rinomina").click());
    const input = container.querySelector<HTMLInputElement>("input")!;
    await act(async () => type(input, "biblioteca"));
    await act(async () => key(input, "Enter"));
    expect(container.querySelector('[role="alert"]')?.textContent).toBe("Esiste già un mix con questo nome.");
    expect(names()).toEqual(["Sera", "Biblioteca"]);
  });

  it("deletes, offering to undo", async () => {
    await act(async () => buttonIn("Sera", "Elimina").click());
    expect(names()).toEqual(["Biblioteca"]);
    const [message, options] = toast.mock.calls[0]!;
    expect(message).toBe("Mix «Sera» eliminato");
    await act(async () => options.action.onClick());
    expect(names()).toEqual(["Sera", "Biblioteca"]);
  });

  it("passes axe", async () => {
    expect(await axeViolations(container)).toEqual([]);
  });
});
