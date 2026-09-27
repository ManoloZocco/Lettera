import { describe, it, expect } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { getSettingsSections } from "./settings-sections";
import { SETTINGS_TAB_IDS } from "./settings-tab-ids";

// React 19 only runs act() without warnings when told it is in a test.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// jsdom has no matchMedia; the appearance tab reads the system colour scheme.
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

describe("settings sections", () => {
  it("list exactly the known tab ids, in order", () => {
    expect(getSettingsSections().map((s) => s.id)).toEqual([...SETTINGS_TAB_IDS]);
  });

  it.each(getSettingsSections().map((s) => [s.id, s.Component] as const))(
    "%s renders",
    (_id, Component) => {
      const host = document.createElement("div");
      const root = createRoot(host);
      act(() => root.render(<Component />));
      expect(host.textContent?.length).toBeGreaterThan(0);
      act(() => root.unmount());
    },
  );
});
