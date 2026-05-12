import { beforeEach, describe, expect, it } from "vitest";
import { useAppStore } from "../src/stores/app-store";

describe("Editor Zoom settings", () => {
  beforeEach(() => {
    useAppStore.setState(useAppStore.getInitialState());
  });

  it("clamps below the minimum", () => {
    useAppStore.getState().setEditorZoom(0.2);
    expect(useAppStore.getState().settings.editorZoom).toBe(0.75);
  });

  it("clamps above the maximum", () => {
    useAppStore.getState().setEditorZoom(2.3);
    expect(useAppStore.getState().settings.editorZoom).toBe(1.5);
  });

  it("snaps to stable increments", () => {
    useAppStore.getState().setEditorZoom(1.23);
    expect(useAppStore.getState().settings.editorZoom).toBe(1.25);
  });

  it("resets to the default zoom", () => {
    useAppStore.getState().setEditorZoom(1.35);
    useAppStore.getState().resetEditorZoom();
    expect(useAppStore.getState().settings.editorZoom).toBe(1);
  });
});
