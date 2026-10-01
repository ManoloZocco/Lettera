import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { CardSettingsPanel } from "./CardSettingsPanel";
import { DEFAULT_CARD_SETTINGS } from "./types";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, opts?: unknown) => (typeof opts === "string" ? opts : key),
  }),
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

describe("CardSettingsPanel", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
  });

  function render(onChange = vi.fn()) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root?.render(<CardSettingsPanel settings={DEFAULT_CARD_SETTINGS} onChange={onChange} />);
    });
    return onChange;
  }

  it("names every switch", () => {
    render();
    const switches = Array.from(container!.querySelectorAll('[role="switch"]'));
    expect(switches.length).toBeGreaterThan(0);
    for (const sw of switches) expect(sw.getAttribute("aria-label")).toBeTruthy();
  });

  it("tells which option of each segmented control is chosen", () => {
    render();
    const groups = Array.from(container!.querySelectorAll('[role="group"]')).filter((g) =>
      g.querySelector("[aria-pressed]"),
    );
    expect(groups.length).toBeGreaterThan(0);
    for (const group of groups) {
      expect(group.getAttribute("aria-label"), "group name").toBeTruthy();
      const pressed = Array.from(group.querySelectorAll("[aria-pressed='true']"));
      expect(pressed.length, "one chosen option").toBeLessThanOrEqual(1);
    }
  });

  it("shows the chosen option with the primary color, not the neutral accent", () => {
    render();
    const chosen = container!.querySelectorAll("[aria-pressed='true']");
    expect(chosen.length).toBeGreaterThan(0);
    for (const el of Array.from(chosen)) {
      expect(el.className).not.toContain("bg-accent");
    }
  });

  it("opens and closes a section with aria-expanded", () => {
    render();
    const header = container!.querySelector<HTMLButtonElement>("h3 button[aria-expanded]")!;
    const before = header.getAttribute("aria-expanded");
    act(() => header.click());
    expect(header.getAttribute("aria-expanded")).toBe(before === "true" ? "false" : "true");
  });

  it("names the stepper buttons after what they change", () => {
    render();
    const names = Array.from(container!.querySelectorAll("button")).map((b) => b.getAttribute("aria-label") ?? "");
    expect(names.some((n) => n.startsWith("cardSettings.decrease"))).toBe(true);
    expect(names.some((n) => n.startsWith("cardSettings.increase"))).toBe(true);
  });
});
