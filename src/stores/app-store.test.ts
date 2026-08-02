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
