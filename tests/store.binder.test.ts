import { describe, it, expect, beforeEach } from "vitest";
import { useAppStore } from "../src/stores/app-store";

describe("App Store - Binder", () => {
  beforeEach(() => {
    useAppStore.setState({ activeProjectDir: null, projectManifest: null });
  });

  it("can open a project", async () => {
    await useAppStore.getState().openProject("/fake/dir", {
      binderVersion: "1.0",
      title: "Test",
      tree: []
    });
    expect(useAppStore.getState().activeProjectDir).toBe("/fake/dir");
    expect(useAppStore.getState().projectManifest?.title).toBe("Test");
  });
});
