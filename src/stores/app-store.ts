import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import type { ThemeMode } from "@/hooks/useTheme";
import type { Editor } from "@tiptap/react";
import { readFile } from "@/lib/tauri";
import { markdownToHtml, isMarkdownContent } from "@/lib/markdown";
import { NEW_FILE, getFileName, getFolderPath, stripExtension } from "@/lib/path-utils";

export interface FileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  children?: FileEntry[];
}

export interface RecentFile {
  name: string;
  path: string;
  folderPath: string;
  lastOpened: string; // ISO date
}

export interface AppSettings {
  themeMode: ThemeMode;
  skipStartScreen: boolean;
  recentFiles: RecentFile[];
  fontSize: number; // editor font size in px (default 18)
  spellcheck: boolean;
}

interface AppState {
  // Settings
  settings: AppSettings;
  setThemeMode: (mode: ThemeMode) => void;
  setSkipStartScreen: (skip: boolean) => void;
  setFontSize: (size: number) => void;
  setSpellcheck: (enabled: boolean) => void;
  addRecentFile: (file: RecentFile) => void;
  loadSettings: (settings: Partial<AppSettings>) => void;

  // Sidebar
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;

  // File system
  currentFolder: string | null;
  setCurrentFolder: (path: string | null) => void;
  fileTree: FileEntry[];
  setFileTree: (tree: FileEntry[]) => void;

  // Current file
  currentFile: string | null;
  setCurrentFile: (path: string | null) => void;
  fileContent: string | null;
  setFileContent: (content: string | null) => void;
  isUnsaved: boolean;
  setUnsaved: (unsaved: boolean) => void;

  // Editor reference
  editor: Editor | null;
  setEditor: (editor: Editor | null) => void;

  // File operations
  openFile: (path: string) => Promise<void>;
  newFile: () => void;

  // Document title
  documentTitle: string;
  setDocumentTitle: (title: string) => void;

  // Word count goal
  wordCountGoal: number | null;
  setWordCountGoal: (goal: number | null) => void;

  // Settings dialog
  settingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;

  // Keyboard shortcuts panel
  shortcutsOpen: boolean;
  setShortcutsOpen: (open: boolean) => void;

  // Save state indicator
  saveState: "idle" | "saving" | "saved";
  setSaveState: (state: "idle" | "saving" | "saved") => void;

  // Writing modes
  typewriterMode: boolean;
  toggleTypewriterMode: () => void;
  focusMode: boolean;
  toggleFocusMode: () => void;
  distractionFree: boolean;
  toggleDistractionFree: () => void;
}

const DEFAULT_SETTINGS: AppSettings = {
  themeMode: "auto",
  skipStartScreen: false,
  recentFiles: [],
  fontSize: 18,
  spellcheck: true,
};

export const useAppStore = create<AppState>()(subscribeWithSelector((set) => ({
  // Settings
  settings: DEFAULT_SETTINGS,
  setThemeMode: (mode) =>
    set((state) => ({
      settings: { ...state.settings, themeMode: mode },
    })),
  setSkipStartScreen: (skip) =>
    set((state) => ({
      settings: { ...state.settings, skipStartScreen: skip },
    })),
  setFontSize: (size) =>
    set((state) => ({
      settings: { ...state.settings, fontSize: Math.max(12, Math.min(28, size)) },
    })),
  setSpellcheck: (enabled) =>
    set((state) => ({
      settings: { ...state.settings, spellcheck: enabled },
    })),
  addRecentFile: (file) =>
    set((state) => {
      const filtered = state.settings.recentFiles.filter(
        (f) => f.path !== file.path
      );
      return {
        settings: {
          ...state.settings,
          recentFiles: [file, ...filtered].slice(0, 10),
        },
      };
    }),
  loadSettings: (settings) =>
    set((state) => ({
      settings: { ...state.settings, ...settings },
    })),

  // Sidebar
  sidebarOpen: false,
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),

  // File system
  currentFolder: null,
  setCurrentFolder: (path) => set({ currentFolder: path }),
  fileTree: [],
  setFileTree: (tree) => set({ fileTree: tree }),

  // Current file
  currentFile: null,
  setCurrentFile: (path) => set({ currentFile: path }),
  fileContent: null,
  setFileContent: (content) => set({ fileContent: content }),
  isUnsaved: false,
  setUnsaved: (unsaved) => set({ isUnsaved: unsaved }),

  // Editor reference
  editor: null,
  setEditor: (editor) => set({ editor }),

  // File operations
  openFile: async (path: string) => {
    try {
      const raw = await readFile(path);
      const content = isMarkdownContent(raw) ? markdownToHtml(raw) : raw;
      const name = getFileName(path);
      const folderPath = getFolderPath(path);
      set({
        currentFile: path,
        fileContent: content,
        documentTitle: stripExtension(name),
        isUnsaved: false,
      });
      const state = useAppStore.getState();
      state.addRecentFile({
        name,
        path,
        folderPath,
        lastOpened: new Date().toISOString(),
      });
    } catch (err) {
      console.error("Failed to open file:", err);
    }
  },

  newFile: () => {
    set({
      currentFile: NEW_FILE,
      fileContent: "",
      documentTitle: "Untitled",
      isUnsaved: false,
    });
  },

  // Document title
  documentTitle: "Lettera",
  setDocumentTitle: (title) => set({ documentTitle: title }),

  // Word count goal
  wordCountGoal: null,
  setWordCountGoal: (goal) => set({ wordCountGoal: goal }),

  // Settings dialog
  settingsOpen: false,
  setSettingsOpen: (open) => set({ settingsOpen: open }),

  // Keyboard shortcuts panel
  shortcutsOpen: false,
  setShortcutsOpen: (open) => set({ shortcutsOpen: open }),

  // Save state indicator
  saveState: "idle",
  setSaveState: (state) => set({ saveState: state }),

  // Writing modes
  typewriterMode: false,
  toggleTypewriterMode: () => set((state) => ({ typewriterMode: !state.typewriterMode })),
  focusMode: false,
  toggleFocusMode: () => set((state) => ({ focusMode: !state.focusMode })),
  distractionFree: false,
  toggleDistractionFree: () => set((state) => {
    const next = !state.distractionFree;
    // When entering distraction-free, hide sidebar
    if (next) return { distractionFree: true, sidebarOpen: false };
    return { distractionFree: false };
  }),
})));
