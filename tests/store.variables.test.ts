import { describe, it, expect, beforeEach } from "vitest";
import { useAppStore } from "../src/stores/app-store";

describe("App Store - Variables", () => {
  beforeEach(() => {
    // Reset Zustand store projectManifest to dummy config with empty variables
    useAppStore.setState({
      activeProjectDir: "/fake/dir",
      projectManifest: {
        binderVersion: "1.0",
        title: "Test Project",
        tree: [],
        compileConfig: {
          separator: "pageBreak",
          autoHeading: true,
          headingLevel: 1,
          fontFamily: "Literata",
          fontSizePt: 11,
          lineSpacing: "onePointFive",
          margins: "normal",
          pageNumbers: true,
          pageNumberPosition: "bottomCenter",
          selectedDocIds: [],
          docOrder: [],
          variables: {},
        },
      },
    });
  });

  it("should initialize empty variables and allow updating them", () => {
    const store = useAppStore.getState();
    expect(store.projectManifest?.compileConfig?.variables).toBeDefined();
    expect(store.projectManifest?.compileConfig?.variables).toEqual({});
    
    useAppStore.getState().updateVariable("protagonista", "Artù");
    expect(useAppStore.getState().projectManifest?.compileConfig?.variables?.["protagonista"]).toBe("Artù");
  });

  it("should allow deleting a variable", () => {
    useAppStore.getState().updateVariable("protagonista", "Artù");
    expect(useAppStore.getState().projectManifest?.compileConfig?.variables?.["protagonista"]).toBe("Artù");

    useAppStore.getState().deleteVariable("protagonista");
    expect(useAppStore.getState().projectManifest?.compileConfig?.variables?.["protagonista"]).toBeUndefined();
  });
});
