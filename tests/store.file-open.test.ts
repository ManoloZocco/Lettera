import { describe, it, expect, beforeEach, vi } from "vitest";
import { useAppStore } from "../src/stores/app-store";
import { NEW_FILE } from "../src/lib/path-utils";
import { readFile, registerTrustedScope } from "../src/lib/tauri";

vi.mock("../src/lib/tauri", () => ({
  readFile: vi.fn(),
  registerTrustedScope: vi.fn(),
  getFileMtime: vi.fn().mockResolvedValue(12345),
}));

describe("File Open on Startup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAppStore.setState(useAppStore.getInitialState());
  });

  it("should close the default empty tab when a pending file is opened on startup", async () => {
    // 1. Simulate skipStartScreen being true, which initializes the store with one blank tab.
    const initialTabId = "tab-1";
    useAppStore.setState({
      panes: [
        {
          tabs: [
            {
              id: initialTabId,
              path: NEW_FILE,
              content: "",
              title: "Untitled",
              isUnsaved: false,
            },
          ],
          activeTabId: initialTabId,
        },
        { tabs: [], activeTabId: null },
      ],
      activePaneIndex: 0,
      tabs: [
        {
          id: initialTabId,
          path: NEW_FILE,
          content: "",
          title: "Untitled",
          isUnsaved: false,
        },
      ],
      activeTabId: initialTabId,
    });

    // Verify initial state: exactly one empty tab is open.
    const store = useAppStore.getState();
    expect(store.panes[0].tabs.length).toBe(1);
    expect(store.panes[0].tabs[0].path).toBe(NEW_FILE);

    // Mock file read content
    vi.mocked(readFile).mockResolvedValue("Hello world");

    // Simulate startup check: we have a pending file
    const pendingFiles = ["/users/dev/novel.md"];

    if (pendingFiles.length > 0) {
      const activePane = store.panes[store.activePaneIndex];
      if (activePane.tabs.length === 1) {
        const onlyTab = activePane.tabs[0];
        if (onlyTab.path === NEW_FILE && !onlyTab.isUnsaved) {
          store.closeTab(onlyTab.id);
        }
      }
    }

    // Now open the pending file
    for (const file of pendingFiles) {
      await store.openFile(file);
    }

    // Verify that the empty tab was closed, and only the opened file remains.
    const finalStore = useAppStore.getState();
    expect(finalStore.panes[0].tabs.length).toBe(1);
    expect(finalStore.panes[0].tabs[0].path).toBe("/users/dev/novel.md");
    expect(finalStore.panes[0].tabs[0].content).toBe("<p>Hello world</p>\n");
    expect(finalStore.activeTabId).toBe(finalStore.panes[0].tabs[0].id);
  });

  it("should NOT close the tab if the single tab is dirty/unsaved", async () => {
    const initialTabId = "tab-1";
    useAppStore.setState({
      panes: [
        {
          tabs: [
            {
              id: initialTabId,
              path: NEW_FILE,
              content: "draft content",
              title: "Untitled",
              isUnsaved: true,
            },
          ],
          activeTabId: initialTabId,
        },
        { tabs: [], activeTabId: null },
      ],
      activePaneIndex: 0,
      tabs: [
        {
          id: initialTabId,
          path: NEW_FILE,
          content: "draft content",
          title: "Untitled",
          isUnsaved: true,
        },
      ],
      activeTabId: initialTabId,
    });

    const store = useAppStore.getState();
    vi.mocked(readFile).mockResolvedValue("Hello world");
    const pendingFiles = ["/users/dev/novel.md"];

    if (pendingFiles.length > 0) {
      const activePane = store.panes[store.activePaneIndex];
      if (activePane.tabs.length === 1) {
        const onlyTab = activePane.tabs[0];
        if (onlyTab.path === NEW_FILE && !onlyTab.isUnsaved) {
          store.closeTab(onlyTab.id);
        }
      }
    }

    for (const file of pendingFiles) {
      await store.openFile(file);
    }

    // Verify that both tabs exist since the original one was dirty/unsaved.
    const finalStore = useAppStore.getState();
    expect(finalStore.panes[0].tabs.length).toBe(2);
    expect(finalStore.panes[0].tabs[0].path).toBe(NEW_FILE);
    expect(finalStore.panes[0].tabs[1].path).toBe("/users/dev/novel.md");
  });
});
