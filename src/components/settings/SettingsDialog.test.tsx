import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAppStore } from "@/stores/app-store";
import { SettingsDialog } from "./SettingsDialog";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addEventListener: () => {},
  removeEventListener: () => {},
  addListener: () => {},
  removeListener: () => {},
  dispatchEvent: () => false,
})) as unknown as typeof window.matchMedia;

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) => (typeof fallback === "string" ? fallback : key),
  }),
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

describe("SettingsDialog", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    useAppStore.setState({ settingsOpen: false });
  });

  function render() {
    useAppStore.setState({ settingsOpen: true });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root?.render(<SettingsDialog />));
  }

  const escape = (init: { prevent?: boolean } = {}) => {
    const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    if (init.prevent) event.preventDefault();
    act(() => {
      window.dispatchEvent(event);
    });
  };

  it("is a dialog named by its heading", () => {
    render();
    const dialog = document.querySelector('[role="dialog"]')!;
    const heading = document.getElementById(dialog.getAttribute("aria-labelledby")!);
    expect(heading?.tagName).toBe("H2");
  });

  it("closes on Escape", () => {
    render();
    escape();
    expect(useAppStore.getState().settingsOpen).toBe(false);
  });

  it("stays open when something inside already used the Escape", () => {
    render();
    escape({ prevent: true });
    expect(useAppStore.getState().settingsOpen).toBe(true);
  });
});
