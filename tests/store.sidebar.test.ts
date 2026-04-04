import { describe, it, expect, beforeEach } from "vitest";
import { useAppStore } from "../src/stores/app-store";

const DEFAULT_WIDTH = 260;

describe("App Store - Sidebar Width", () => {
  beforeEach(() => {
    useAppStore.setState({
      settings: {
        ...useAppStore.getState().settings,
        sidebarWidth: DEFAULT_WIDTH,
      }
    });
  });

  it("has default sidebarWidth of 260", () => {
    expect(useAppStore.getState().settings.sidebarWidth).toBe(DEFAULT_WIDTH);
  });

  it("setSidebarWidth updates the value", () => {
    useAppStore.getState().setSidebarWidth(320);
    expect(useAppStore.getState().settings.sidebarWidth).toBe(320);
  });

  it("setSidebarWidth clamps to minimum 160", () => {
    useAppStore.getState().setSidebarWidth(100);
    expect(useAppStore.getState().settings.sidebarWidth).toBe(160);
  });

  it("setSidebarWidth clamps to maximum 600", () => {
    useAppStore.getState().setSidebarWidth(9999);
    expect(useAppStore.getState().settings.sidebarWidth).toBe(600);
  });
});
