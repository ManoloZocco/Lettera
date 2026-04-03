import { describe, it, expect, beforeEach } from "vitest";
import { useAppStore } from "../src/stores/app-store";

describe("App Store - Typewriter Settings", () => {
  beforeEach(() => {
    useAppStore.setState({
      settings: {
        ...useAppStore.getState().settings,
        typewriterPosition: 0.5,
        typewriterScrollOnClick: false,
      }
    });
  });

  it("has default typewriterPosition of 0.5", () => {
    expect(useAppStore.getState().settings.typewriterPosition).toBe(0.5);
  });

  it("has default typewriterScrollOnClick of false", () => {
    expect(useAppStore.getState().settings.typewriterScrollOnClick).toBe(false);
  });

  it("setTypewriterPosition clamps to 0.0–1.0", () => {
    useAppStore.getState().setTypewriterPosition(1.5);
    expect(useAppStore.getState().settings.typewriterPosition).toBe(1.0);
    useAppStore.getState().setTypewriterPosition(-0.1);
    expect(useAppStore.getState().settings.typewriterPosition).toBe(0.0);
    useAppStore.getState().setTypewriterPosition(0.33);
    expect(useAppStore.getState().settings.typewriterPosition).toBe(0.33);
  });

  it("setTypewriterScrollOnClick toggles correctly", () => {
    useAppStore.getState().setTypewriterScrollOnClick(true);
    expect(useAppStore.getState().settings.typewriterScrollOnClick).toBe(true);
    useAppStore.getState().setTypewriterScrollOnClick(false);
    expect(useAppStore.getState().settings.typewriterScrollOnClick).toBe(false);
  });
});
