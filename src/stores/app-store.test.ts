import { beforeEach, describe, expect, it } from "vitest";
import { useAppStore, findTabInPanes, sharesFileWith, type PaneState, type RecentFile, type Tab } from "./app-store";
import { NEW_FILE } from "@/lib/path-utils";

function tab(id: string, overrides: Partial<Tab> = {}): Tab {
  return { id, path: `/notes/${id}.md`, title: id, content: "", isUnsaved: false, ...overrides };
}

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

describe("markdownPreviewScrollSync", () => {
  beforeEach(() => {
    useAppStore.setState(useAppStore.getInitialState());
  });

  it("is on by default", () => {
    expect(useAppStore.getState().settings.markdownPreviewScrollSync).toBe(true);
  });

  it("is switched by its setter", () => {
    useAppStore.getState().setMarkdownPreviewScrollSync(false);
    expect(useAppStore.getState().settings.markdownPreviewScrollSync).toBe(false);
    useAppStore.getState().setMarkdownPreviewScrollSync(true);
    expect(useAppStore.getState().settings.markdownPreviewScrollSync).toBe(true);
  });

  it("is on when a settings file saved before the field existed is loaded", () => {
    useAppStore.getState().loadSettings({ fontSize: 18 });
    expect(useAppStore.getState().settings.markdownPreviewScrollSync).toBe(true);
  });

  it("keeps the value stored in a settings file that has it", () => {
    useAppStore.getState().loadSettings({ markdownPreviewScrollSync: false });
    expect(useAppStore.getState().settings.markdownPreviewScrollSync).toBe(false);
  });
});

describe("findTabInPanes", () => {
  const panes: [PaneState, PaneState] = [
    { tabs: [tab("a")], activeTabId: "a" },
    { tabs: [tab("b")], activeTabId: "b" },
  ];

  it("finds the tab in pane 1 when pane 0 does not hold it", () => {
    const found = findTabInPanes({ panes }, (t) => t.id === "b");
    expect(found?.pane).toBe(1);
    expect(found?.tab.id).toBe("b");
  });

  it("is null when no pane holds a matching tab", () => {
    expect(findTabInPanes({ panes }, (t) => t.id === "z")).toBeNull();
  });
});

describe("sharesFileWith", () => {
  it("is true for a tab of the same file and kind", () => {
    expect(sharesFileWith(tab("x"), tab("y", { path: "/notes/x.md" }))).toBe(true);
  });

  it("is false for a twin of another kind: a code tab and its rich-text tab keep their own text", () => {
    expect(sharesFileWith(tab("x", { kind: "code" }), tab("y", { path: "/notes/x.md" }))).toBe(false);
  });

  it("is false for an untitled document", () => {
    expect(sharesFileWith(tab("x", { path: NEW_FILE }), tab("y", { path: NEW_FILE }))).toBe(false);
  });
});
