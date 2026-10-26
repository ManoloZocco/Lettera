import { beforeEach, describe, expect, it } from "vitest";
import { useAppStore, type RecentFile } from "./app-store";

const RECENT: RecentFile = {
  name: "recent.md",
  path: "/local/recent.md",
  folderPath: "/local",
  lastOpened: "2026-08-02T00:00:00.000Z",
};

describe("importSettings", () => {
  beforeEach(() => {
    useAppStore.getState().loadSettings({
      syncFolder: "",
      syncFolderMigrated: true,
      recentFiles: [RECENT],
      pinnedFiles: ["/local/pinned.md"],
      fontSize: 16,
    });
  });

  it("ignores the retired cloud folder carried by a pre-upgrade export", () => {
    useAppStore.getState().importSettings({
      syncFolder: "/Dropbox/Lettera",
      fontSize: 20,
    });

    const settings = useAppStore.getState().settings;
    expect(settings.syncFolder).toBe("");
    expect(settings.syncFolderMigrated).toBe(true);
    expect(settings.fontSize).toBe(20);
  });

  it("keeps the migrated flag even when the import explicitly clears it", () => {
    useAppStore.getState().importSettings({
      syncFolder: "/Dropbox/Lettera",
      syncFolderMigrated: false,
    });

    expect(useAppStore.getState().settings.syncFolderMigrated).toBe(true);
  });

  it("still protects recent and pinned files", () => {
    useAppStore.getState().importSettings({
      recentFiles: [{ ...RECENT, path: "/imported/other.md" }],
      pinnedFiles: [],
    });

    const settings = useAppStore.getState().settings;
    expect(settings.recentFiles).toEqual([RECENT]);
    expect(settings.pinnedFiles).toEqual(["/local/pinned.md"]);
  });
});

describe("setCurrentFolder", () => {
  const manifest = { binderVersion: "1.0", title: "Il libro", tree: [] };

  beforeEach(() => {
    useAppStore.setState({ currentFolder: "/Libro", activeProjectDir: "/Libro", projectManifest: manifest });
  });

  it("closes the project when the new folder is outside it", () => {
    useAppStore.getState().setCurrentFolder("/Appunti");

    const state = useAppStore.getState();
    expect(state.currentFolder).toBe("/Appunti");
    expect(state.activeProjectDir).toBeNull();
    expect(state.projectManifest).toBeNull();
  });

  it("does not take a sibling with the same prefix for a folder inside the project", () => {
    useAppStore.getState().setCurrentFolder("/Libro secondo");

    expect(useAppStore.getState().activeProjectDir).toBeNull();
  });

  it("keeps the project for its own folder and the folders inside it", () => {
    useAppStore.getState().setCurrentFolder("/Libro/");
    expect(useAppStore.getState().activeProjectDir).toBe("/Libro");

    useAppStore.getState().setCurrentFolder("/Libro/Capitoli");
    expect(useAppStore.getState().activeProjectDir).toBe("/Libro");
    expect(useAppStore.getState().projectManifest).toBe(manifest);
  });
});
