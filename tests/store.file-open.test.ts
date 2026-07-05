import { describe, it, expect, beforeEach, vi } from "vitest";
import { useAppStore } from "../src/stores/app-store";
import { NEW_FILE } from "../src/lib/path-utils";
import { readFile, registerTrustedScope } from "../src/lib/tauri";

vi.mock("../src/lib/tauri", () => ({
  readFile: vi.fn(),
  registerTrustedScope: vi.fn(),
  getFileMtime: vi.fn().mockResolvedValue(12345),
}));

describe("File Open on Startup (Optimized)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAppStore.setState(useAppStore.getInitialState());
  });

  it("should initialize empty by default", () => {
    const store = useAppStore.getState();
    expect(store.panes[0].tabs.length).toBe(0);
    expect(store.tabs.length).toBe(0);
    expect(store.activeTabId).toBeNull();
    expect(store.currentFile).toBeNull();
  });

  it("should load only the pending files when opened via file association on startup", async () => {
    const store = useAppStore.getState();
    vi.mocked(readFile).mockResolvedValue("Hello world");

    // Simulate flow: check for pending files and open them
    const pendingFiles = ["/users/dev/novel.md"];
    if (pendingFiles.length > 0) {
      for (const file of pendingFiles) {
        await store.openFile(file);
      }
    } else {
      const { skipStartScreen } = store.settings;
      if (skipStartScreen) {
        store.newFile();
      }
    }

    // Verify only the opened file exists, no empty/untitled tab was ever created
    const finalStore = useAppStore.getState();
    expect(finalStore.panes[0].tabs.length).toBe(1);
    expect(finalStore.panes[0].tabs[0].path).toBe("/users/dev/novel.md");
    expect(finalStore.panes[0].tabs[0].content).toBe("<p>Hello world</p>\n");
    expect(finalStore.activeTabId).toBe(finalStore.panes[0].tabs[0].id);
  });

  it("should load a new empty file if no pending files and skipStartScreen is true", () => {
    const store = useAppStore.getState();
    
    // Simulate setting skipStartScreen to true
    useAppStore.setState({
      settings: {
        ...store.settings,
        skipStartScreen: true,
      }
    });

    const currentStore = useAppStore.getState();
    const pendingFiles: string[] = [];

    if (pendingFiles.length > 0) {
      // not run
    } else {
      const { skipStartScreen } = currentStore.settings;
      if (skipStartScreen) {
        currentStore.newFile();
      }
    }

    const finalStore = useAppStore.getState();
    expect(finalStore.panes[0].tabs.length).toBe(1);
    expect(finalStore.panes[0].tabs[0].path).toBe(NEW_FILE);
  });

  it("should remain empty if no pending files and skipStartScreen is false", () => {
    const store = useAppStore.getState();
    
    useAppStore.setState({
      settings: {
        ...store.settings,
        skipStartScreen: false,
      }
    });

    const currentStore = useAppStore.getState();
    const pendingFiles: string[] = [];

    if (pendingFiles.length > 0) {
      // not run
    } else {
      const { skipStartScreen } = currentStore.settings;
      if (skipStartScreen) {
        currentStore.newFile();
      }
    }

    const finalStore = useAppStore.getState();
    expect(finalStore.panes[0].tabs.length).toBe(0);
  });
});
