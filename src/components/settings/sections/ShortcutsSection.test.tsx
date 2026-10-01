import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAppStore } from "@/stores/app-store";
import { ShortcutsSection } from "./ShortcutsSection";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) => (typeof fallback === "string" ? fallback : key),
  }),
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

describe("ShortcutsSection recording", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    useAppStore.setState({ keybindings: {} });
  });

  function render() {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root?.render(<ShortcutsSection />));
  }

  const press = (init: KeyboardEventInit, target: EventTarget = document.body) =>
    act(() => {
      target.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }));
    });

  const trigger = () => container!.querySelector<HTMLButtonElement>('[id^="shortcut-trigger-"]')!;

  it("names each shortcut button after its action and current keys", () => {
    render();
    expect(trigger().getAttribute("aria-label")).toMatch(/^.+: .+/);
  });

  it("moves focus into the capture box when recording starts", () => {
    render();
    act(() => trigger().click());
    const capture = document.getElementById("shortcut-capture")!;
    expect(capture).not.toBeNull();
    expect(document.activeElement).toBe(capture);
  });

  it("records a combination, then confirms it from the keyboard and returns focus", () => {
    render();
    const id = trigger().id;
    act(() => trigger().click());
    press({ key: "j", ctrlKey: true, altKey: true, code: "KeyJ" });
    expect(container!.querySelector('[role="status"]')?.textContent).toContain("J");
    press({ key: "Enter" });
    expect(document.getElementById("shortcut-capture")).toBeNull();
    expect(Object.values(useAppStore.getState().keybindings)).toContain("Mod+Alt+J");
    expect(document.activeElement).toBe(document.getElementById(id));
  });

  it("does not swallow Tab, so OK and Cancel can be reached", () => {
    render();
    act(() => trigger().click());
    const tab = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    act(() => {
      document.body.dispatchEvent(tab);
    });
    expect(tab.defaultPrevented).toBe(false);
  });

  it("lets Enter press the focused Cancel button instead of confirming", () => {
    render();
    act(() => trigger().click());
    press({ key: "j", ctrlKey: true, altKey: true, code: "KeyJ" });
    const cancel = Array.from(container!.querySelectorAll("button")).find((b) => b.textContent === "common.cancel")!;
    cancel.focus();
    const enter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    act(() => {
      cancel.dispatchEvent(enter);
    });
    expect(enter.defaultPrevented).toBe(false);
    expect(Object.keys(useAppStore.getState().keybindings)).toHaveLength(0);
  });

  it("cancels with Escape and gives focus back", () => {
    render();
    const id = trigger().id;
    act(() => trigger().click());
    press({ key: "Escape" });
    expect(document.getElementById("shortcut-capture")).toBeNull();
    expect(document.activeElement).toBe(document.getElementById(id));
  });
});
