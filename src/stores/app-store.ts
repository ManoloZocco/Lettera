import { create } from "zustand";
import type { ThemeMode } from "@/hooks/useTheme";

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
}

interface AppState {
  // Settings
  settings: AppSettings;
  setThemeMode: (mode: ThemeMode) => void;
  setSkipStartScreen: (skip: boolean) => void;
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
  isUnsaved: boolean;
  setUnsaved: (unsaved: boolean) => void;

  // Document title
  documentTitle: string;
  setDocumentTitle: (title: string) => void;

  // Word count goal
  wordCountGoal: number | null;
  setWordCountGoal: (goal: number | null) => void;

  // Settings dialog
  settingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
}

const DEFAULT_SETTINGS: AppSettings = {
  themeMode: "auto",
  skipStartScreen: false,
  recentFiles: [],
};

export const useAppStore = create<AppState>((set) => ({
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
  isUnsaved: false,
  setUnsaved: (unsaved) => set({ isUnsaved: unsaved }),

  // Document title
  documentTitle: "Lettera",
  setDocumentTitle: (title) => set({ documentTitle: title }),

  // Word count goal
  wordCountGoal: null,
  setWordCountGoal: (goal) => set({ wordCountGoal: goal }),

  // Settings dialog
  settingsOpen: false,
  setSettingsOpen: (open) => set({ settingsOpen: open }),
}));
