import { describe, expect, it } from "vitest";
import {
  SETTINGS_WINDOW_LABEL,
  getSettingsWindowInitialTab,
  getSettingsWindowUrl,
  isSettingsWindow,
  normalizeSettingsTabId,
} from "./settings-window";

describe("settings window routing", () => {
  it("recognizes the native settings window by label", () => {
    expect(isSettingsWindow(SETTINGS_WINDOW_LABEL, "")).toBe(true);
  });

  it("recognizes browser/dev settings mode from the query string", () => {
    expect(isSettingsWindow("main", "?window=settings")).toBe(true);
  });

  it("keeps the main window on the main app route", () => {
    expect(isSettingsWindow("main", "")).toBe(false);
  });

  it("builds a settings window URL that preserves unrelated query params", () => {
    expect(getSettingsWindowUrl("/?debug=true")).toBe("/?debug=true&window=settings");
  });

  it("builds a settings window URL with a specific initial tab", () => {
    expect(getSettingsWindowUrl("/?debug=true", "about")).toBe("/?debug=true&window=settings&tab=about");
  });

  it("parses the initial tab from the query string", () => {
    expect(getSettingsWindowInitialTab("?window=settings&tab=about")).toBe("about");
  });
});

describe("settings tab id normalization", () => {
  it("maps the retired saving tab onto vault & data", () => {
    expect(normalizeSettingsTabId("saving")).toBe("vaultData");
  });

  it("maps the retired sync tab onto vault & data", () => {
    expect(normalizeSettingsTabId("sync")).toBe("vaultData");
  });

  it("keeps a current tab id untouched", () => {
    expect(normalizeSettingsTabId("appearance")).toBe("appearance");
  });

  it.each([
    ["typewriter", "writingModes"],
    ["experience", "sounds"],
    ["statistics", "dailyWriting"],
    ["pomodoro", "dailyWriting"],
  ])("maps the retired %s tab onto %s", (retired, current) => {
    expect(normalizeSettingsTabId(retired)).toBe(current);
  });

  it("returns null for an unknown id", () => {
    expect(normalizeSettingsTabId("nonesiste")).toBeNull();
  });
});
