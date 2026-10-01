import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAppStore } from "@/stores/app-store";
import { darkCounterpart, useThemeScheduler } from "./useThemeScheduler";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Probe() {
  useThemeScheduler();
  return null;
}

describe("darkCounterpart", () => {
  it("keeps a dark theme, pairs high contrast, and falls back to dark", () => {
    expect(darkCounterpart("nord")).toBe("nord");
    expect(darkCounterpart("high-contrast-light")).toBe("high-contrast-dark");
    expect(darkCounterpart("sepia")).toBe("dark");
    expect(darkCounterpart("light")).toBe("dark");
  });
});

describe("useThemeScheduler", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  beforeEach(() => {
    window.matchMedia ??= ((query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    vi.useFakeTimers();
  });

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    vi.useRealTimers();
    document.documentElement.removeAttribute("data-theme");
    document.documentElement.style.removeProperty("--primary");
  });

  function mount(hour: number, mode: string, enabled = true) {
    vi.setSystemTime(new Date(2026, 9, 1, hour, 0, 0));
    useAppStore.setState((s) => ({
      settings: {
        ...s.settings,
        themeMode: mode as never,
        accentColor: "green" as never,
        themeSchedule: { enabled, darkFrom: "20:00", darkTo: "07:00" },
      },
    }));
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root?.render(<Probe />));
  }

  const theme = () => document.documentElement.getAttribute("data-theme");

  it("shows the chosen theme outside the dark window, so Sepia and Paper can be picked", () => {
    mount(12, "sepia");
    expect(theme()).toBe("sepia");
  });

  it("shows a dark theme inside the window", () => {
    mount(22, "sepia");
    expect(theme()).toBe("dark");
  });

  it("keeps a dark chosen theme inside the window", () => {
    mount(22, "dracula");
    expect(theme()).toBe("dracula");
  });

  it("pairs high contrast inside the window", () => {
    mount(22, "high-contrast-light");
    expect(theme()).toBe("high-contrast-dark");
  });

  it("applies the accent shade that belongs to the theme it switched to", () => {
    mount(12, "light");
    const light = document.documentElement.style.getPropertyValue("--primary");
    act(() => root?.unmount());
    container?.remove();
    mount(22, "light");
    const dark = document.documentElement.style.getPropertyValue("--primary");
    expect(light).not.toBe("");
    expect(dark).not.toBe("");
    expect(dark).not.toBe(light);
  });

  it("follows the user's choice when the schedule is off", () => {
    mount(22, "paper", false);
    expect(theme()).toBe("paper");
  });
});
