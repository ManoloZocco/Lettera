import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({ Channel: class {}, invoke: vi.fn() }));

import "@/i18n";
import { defaultAmbientMix } from "@/lib/ambient-mix";
import { useAppStore } from "@/stores/app-store";
import { SaveMixDialog } from "./SaveMixDialog";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
const onOpenChange = vi.fn();
const input = () => document.querySelector<HTMLInputElement>("form input")!;
const type = (value: string) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  setter.call(input(), value);
  input().dispatchEvent(new Event("input", { bubbles: true }));
};
const submit = () => input().form!.requestSubmit();

beforeEach(async () => {
  onOpenChange.mockReset();
  useAppStore.getState().loadSettings({ ambientMix: defaultAmbientMix(), ambientMixes: [] });
  useAppStore.getState().setAmbientChannel("rain", { on: true });
  useAppStore.getState().saveAmbientMix("Mix 1");
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => root.render(<SaveMixDialog open onOpenChange={onOpenChange} />));
});

afterEach(() => act(() => root.unmount()));

describe("SaveMixDialog", () => {
  it("suggests the first free name", () => {
    expect(input().value).toBe("Mix 2");
  });

  it("refuses a name another mix has, and says why", async () => {
    await act(async () => type("  mix 1 "));
    await act(async () => submit());
    expect(document.querySelector('[role="alert"]')?.textContent).toBe("Esiste già un mix con questo nome.");
    expect(useAppStore.getState().settings.ambientMixes).toHaveLength(1);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("saves under a new name and closes", async () => {
    await act(async () => type("Notte di pioggia"));
    await act(async () => submit());
    expect(useAppStore.getState().settings.ambientMixes.map((m) => m.name)).toEqual(["Mix 1", "Notte di pioggia"]);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
