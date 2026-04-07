import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import type { ThemeMode } from "@/hooks/useTheme";
import type { Editor } from "@tiptap/react";
import { readFile, readImageBase64, registerTrustedScope } from "@/lib/tauri";
import { markdownToHtml, isMarkdownContent, resolveImagePaths } from "@/lib/markdown";
import type { KeybindingsMap, ActionId } from "@/lib/keybindings";
import type { SnippetsList } from "@/lib/snippets";
import type { WritingStats } from "@/lib/writing-stats";
import { NEW_FILE, getFileName, getFolderPath, stripExtension } from "@/lib/path-utils";
import { isImageFile } from "@/lib/file-icons";
import type { CardSettings, CardPreset } from "@/components/card-mode/types";
import i18n from "@/i18n";

export interface FileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  children?: FileEntry[];
  modifiedAt?: number;
}

export interface RecentFile {
  name: string;
  path: string;
  folderPath: string;
  lastOpened: string; // ISO date
}

/** Bundled + system default; use `os:Family Name` for OS-installed fonts (from Tauri). */
export type FontFamily =
  | "Literata"
  | "Inter"
  | "JetBrains Mono"
  | "Special Elite"
  | "system"
  | `os:${string}`;
export type LineHeight = "compact" | "normal" | "airy";
export type EditorWidth = "narrow" | "normal" | "wide" | "full";
export type ParagraphIndent = "none" | "first-line";
export type AccentColor = "blue" | "purple" | "green" | "teal";
export type PdfMargins = "narrow" | "normal" | "wide";
export type ExportPdfLineSpacing = "single" | "onePointFive" | "double";
export type DocxStyle = "classic" | "modern";

export interface AppSettings {
  themeMode: ThemeMode;
  skipStartScreen: boolean;
  recentFiles: RecentFile[];
  pinnedFiles: string[];
  fontSize: number; // editor font size in px (default 18)
  spellcheck: boolean;
  fontFamily: FontFamily;
  lineHeight: LineHeight;
  editorWidth: EditorWidth;
  paragraphIndent: ParagraphIndent;
  accentColor: AccentColor;
  smartTypography: boolean;
  autoCloseBrackets: boolean;
  dailyWordGoal: number; // 0 = disabled
  autoSaveInterval: number; // debounce ms: 0 = off, 1000/2000/5000/15000/30000/60000
  backupFolder: string; // empty = disabled
  backupInterval: number; // ms: 300000 (5min) / 3600000 (1hr) / 86400000 (daily)
  syncFolder: string; // empty = disabled; path to cloud folder with Lettera config
  language: string; // "it" | "en" | any ISO 639-1 code

  // Export defaults (PDF/DOCX)
  exportPdfMargins: PdfMargins;
  exportPdfFontSizePt: number; // 10-14
  exportPdfLineSpacing: ExportPdfLineSpacing;
  exportDocxStyle: DocxStyle;

  // Pomodoro settings
  pomodoroWorkDuration: number; // in minutes
  pomodoroShortBreakDuration: number; // in minutes
  pomodoroLongBreakDuration: number; // in minutes
  pomodoroSessionsUntilLongBreak: number;

  // Audio Experience
  typingSound: "typewriter" | "mechanical" | "click" | "none";
  ambientSound: "rain" | "forest" | "whitenoise" | "none";
  typingVolume: number; // 0-1
  ambientVolume: number; // 0-1

  // Typewriter settings
  typewriterPosition: number;       // 0.0–1.0, default 0.5
  typewriterScrollOnClick: boolean; // default false
  focusModeOpacity: number; // 0.0–1.0, default 0.25

  // Sidebar
  sidebarWidth: number; // px, default 260
  sidebarFileView: "tree" | "card";

  // Diagrams
  mermaidSplitView: boolean; // show code + preview side by side (default false)

  // Distraction-free background
  distractionFreeBackground: DistractionFreeBackground;
  distractionFreeFontSize: number;  // 14–36, default 20
  distractionFreeWidth: number;     // 500–1200, default 720
}

export type DistractionFreeBackground =
  | "default"
  | "warm-paper"
  | "cool-night"
  | "deep-ocean"
  | "forest-mist"
  | "sunset-glow"
  | "pure-dark";

// ── Multi-tab types ──────────────────────────────────────
export interface Tab {
  id: string;
  path: string;        // file path or NEW_FILE sentinel
  content: string;     // HTML content for TipTap, or raw markdown for Card Mode
  title: string;       // display title (filename without extension)
  isUnsaved: boolean;
  isCardMode?: boolean; // true if file has cardMode: true in frontmatter
}

let nextTabId = 1;
function generateTabId(): string {
  return `tab-${nextTabId++}`;
}

// ── Store interface ──────────────────────────────────────
interface AppState {
  // Settings
  settings: AppSettings;
  setThemeMode: (mode: ThemeMode) => void;
  setSkipStartScreen: (skip: boolean) => void;
  setFontSize: (size: number) => void;
  setSpellcheck: (enabled: boolean) => void;
  setFontFamily: (family: FontFamily) => void;
  setLineHeight: (height: LineHeight) => void;
  setEditorWidth: (width: EditorWidth) => void;
  setParagraphIndent: (indent: ParagraphIndent) => void;
  setAccentColor: (color: AccentColor) => void;
  setSmartTypography: (enabled: boolean) => void;
  setAutoCloseBrackets: (enabled: boolean) => void;
  setMermaidSplitView: (enabled: boolean) => void;
  setDailyWordGoal: (goal: number) => void;
  setAutoSaveInterval: (ms: number) => void;
  setBackupFolder: (path: string) => void;
  setBackupInterval: (ms: number) => void;
  setSyncFolder: (path: string) => void;
  setLanguage: (lang: string) => void;
  setExportPdfMargins: (margins: PdfMargins) => void;
  setExportPdfFontSizePt: (fontSizePt: number) => void;
  setExportPdfLineSpacing: (lineSpacing: ExportPdfLineSpacing) => void;
  setExportDocxStyle: (style: DocxStyle) => void;

  // Audio settings setters
  setTypingSound: (sound: AppSettings["typingSound"]) => void;
  setAmbientSound: (sound: AppSettings["ambientSound"]) => void;
  setTypingVolume: (volume: number) => void;
  setAmbientVolume: (volume: number) => void;

  // Pomodoro settings setters
  setPomodoroWorkDuration: (duration: number) => void;
  setPomodoroShortBreakDuration: (duration: number) => void;
  setPomodoroLongBreakDuration: (duration: number) => void;
  setPomodoroSessionsUntilLongBreak: (sessions: number) => void;
  setDistractionFreeBackground: (bg: DistractionFreeBackground) => void;
  setDistractionFreeFontSize: (size: number) => void;
  setDistractionFreeWidth: (width: number) => void;
  togglePinnedFile: (path: string) => void;

  addRecentFile: (file: RecentFile) => void;
  loadSettings: (settings: Partial<AppSettings>) => void;
  syncSettings: (settings: Partial<AppSettings>) => void;

  // Sidebar
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setSidebarWidth: (width: number) => void;
  setSidebarFileView: (view: "tree" | "card") => void;
  sidebarActiveTab: "files" | "outline" | "stats" | "card";
  setSidebarActiveTab: (tab: "files" | "outline" | "stats" | "card") => void;

  // File system
  currentFolder: string | null;
  setCurrentFolder: (path: string | null) => void;
  fileTree: FileEntry[];
  setFileTree: (tree: FileEntry[]) => void;
  reorderFileTree: (parentPath: string | null, fromIndex: number, toIndex: number) => void;

  // Binder Project
  activeProjectDir: string | null;
  projectManifest: import("../lib/binder").BinderManifest | null;
  openProject: (dir: string, manifest: import("../lib/binder").BinderManifest) => Promise<void>;

  // ── Tabs ──────────────────────────────────────────────
  tabs: Tab[];
  activeTabId: string | null;
  switchTab: (tabId: string) => void;
  closeTab: (tabId: string) => void;
  safeCloseTab: (tabId: string) => Promise<void>;
  closeOtherTabs: (tabId: string) => void;
  reorderTabs: (fromIndex: number, toIndex: number) => void;

  // Derived from active tab (backward-compatible)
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

  // Document title (derived from active tab)
  documentTitle: string;
  setDocumentTitle: (title: string) => void;

  // Settings dialog
  settingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
  openSettingsWindow: () => Promise<void>;

  // Window info
  windowLabel: string;

  // Keyboard shortcuts panel
  shortcutsOpen: boolean;
  setShortcutsOpen: (open: boolean) => void;

  // Keybindings (custom keyboard shortcuts — separate from settings)
  keybindings: KeybindingsMap;
  setKeybindings: (keybindings: KeybindingsMap) => void;
  updateKeybinding: (actionId: ActionId, combo: string) => void;
  resetKeybinding: (actionId: ActionId) => void;
  resetAllKeybindings: () => void;

  // Snippets (text expansion — separate from settings)
  snippets: SnippetsList;
  setSnippets: (snippets: SnippetsList) => void;
  addSnippet: (snippet: SnippetsList[number]) => void;
  updateSnippet: (id: string, patch: Partial<SnippetsList[number]>) => void;
  removeSnippet: (id: string) => void;

  // Writing statistics (persisted to writing-stats.json)
  writingStats: WritingStats;
  setWritingStats: (stats: WritingStats) => void;
  updateWritingStats: (updater: (stats: WritingStats) => WritingStats) => void;

  // Save state indicator
  saveState: "idle" | "saving" | "saved";
  setSaveState: (state: "idle" | "saving" | "saved") => void;

  // Import state indicator
  importState: "idle" | "importing";
  setImportState: (state: "idle" | "importing") => void;

  // Typewriter settings setters
  setTypewriterPosition: (position: number) => void;
  setTypewriterScrollOnClick: (enabled: boolean) => void;
  setFocusModeOpacity: (opacity: number) => void;

  // Writing modes
  typewriterMode: boolean;
  toggleTypewriterMode: () => void;
  focusMode: boolean;
  toggleFocusMode: () => void;
  dialogueFocus: boolean;
  toggleDialogueFocus: () => void;
  distractionFree: boolean;
  toggleDistractionFree: () => void;
  setWritingMode: (mode: "normal" | "focus" | "dialogue" | "distraction") => void;

  // Card Mode
  activeCardSettings: CardSettings | null;
  setActiveCardSettings: (settings: CardSettings | null) => void;
  /** Toggle card mode for the active tab. Pass the live editor for fresh HTML. */
  toggleCardMode: (editor: Editor | null) => void;
  cardPresets: CardPreset[];
  addCardPreset: (preset: CardPreset) => void;
  removeCardPreset: (id: string) => void;
  updateCardPreset: (id: string, preset: Partial<CardPreset>) => void;

  // Compile Dialog
  compileDialogOpen: boolean;
  setCompileDialogOpen: (open: boolean) => void;
}

const DEFAULT_SETTINGS: AppSettings = {
  themeMode: "auto",
  skipStartScreen: false,
  recentFiles: [],
  pinnedFiles: [],
  fontSize: 18,
  spellcheck: true,
  fontFamily: "Literata",
  lineHeight: "normal",
  editorWidth: "normal",
  paragraphIndent: "none",
  accentColor: "blue",
  smartTypography: true,
  autoCloseBrackets: false,
  dailyWordGoal: 0,
  autoSaveInterval: 2000,
  backupFolder: "",
  backupInterval: 300000,
  syncFolder: "",
  language: "it",

  exportPdfMargins: "normal",
  exportPdfFontSizePt: 11,
  exportPdfLineSpacing: "onePointFive",
  exportDocxStyle: "classic",

  pomodoroWorkDuration: 25,
  pomodoroShortBreakDuration: 5,
  pomodoroLongBreakDuration: 15,
  pomodoroSessionsUntilLongBreak: 4,

  typingSound: "none",
  ambientSound: "none",
  typingVolume: 0.5,
  ambientVolume: 0.3,

  typewriterPosition: 0.5,
  typewriterScrollOnClick: false,
  focusModeOpacity: 0.25,
  sidebarWidth: 260,
  sidebarFileView: "tree" as const,
  mermaidSplitView: false,
  distractionFreeBackground: "default",
  distractionFreeFontSize: 20,
  distractionFreeWidth: 720,
};

// ── Helper: update active tab fields ─────────────────────
function updateActiveTab(
  state: { tabs: Tab[]; activeTabId: string | null },
  patch: Partial<Tab>,
) {
  return {
    tabs: state.tabs.map((t) =>
      t.id === state.activeTabId ? { ...t, ...patch } : t
    ),
  };
}

export const useAppStore = create<AppState>()(subscribeWithSelector((set, get) => ({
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
  setFontFamily: (family) =>
    set((state) => ({
      settings: { ...state.settings, fontFamily: family },
    })),
  setLineHeight: (height) =>
    set((state) => ({
      settings: { ...state.settings, lineHeight: height },
    })),
  setEditorWidth: (width) =>
    set((state) => ({
      settings: { ...state.settings, editorWidth: width },
    })),
  setParagraphIndent: (indent) =>
    set((state) => ({
      settings: { ...state.settings, paragraphIndent: indent },
    })),
  setAccentColor: (color) =>
    set((state) => ({
      settings: { ...state.settings, accentColor: color },
    })),
  setSmartTypography: (enabled) =>
    set((state) => ({
      settings: { ...state.settings, smartTypography: enabled },
    })),
  setAutoCloseBrackets: (enabled) =>
    set((state) => ({
      settings: { ...state.settings, autoCloseBrackets: enabled },
    })),
  setMermaidSplitView: (enabled) =>
    set((state) => ({
      settings: { ...state.settings, mermaidSplitView: enabled },
    })),
  setDailyWordGoal: (goal) =>
    set((state) => ({
      settings: { ...state.settings, dailyWordGoal: goal },
    })),
  setAutoSaveInterval: (ms) =>
    set((state) => ({
      settings: { ...state.settings, autoSaveInterval: ms },
    })),
  setBackupFolder: (path) =>
    set((state) => ({
      settings: { ...state.settings, backupFolder: path },
    })),
  setBackupInterval: (ms) =>
    set((state) => ({
      settings: { ...state.settings, backupInterval: ms },
    })),
  setSyncFolder: (path) =>
    set((state) => ({
      settings: { ...state.settings, syncFolder: path },
    })),
  setLanguage: (lang) => {
    set((state) => ({
      settings: { ...state.settings, language: lang },
    }));
    i18n.changeLanguage(lang);
  },
  setExportPdfMargins: (margins) =>
    set((state) => ({
      settings: { ...state.settings, exportPdfMargins: margins },
    })),
  setExportPdfFontSizePt: (fontSizePt) =>
    set((state) => ({
      settings: {
        ...state.settings,
        exportPdfFontSizePt: Math.max(10, Math.min(14, fontSizePt)),
      },
    })),
  setExportPdfLineSpacing: (lineSpacing) =>
    set((state) => ({
      settings: { ...state.settings, exportPdfLineSpacing: lineSpacing },
    })),
  setExportDocxStyle: (style) =>
    set((state) => ({
      settings: { ...state.settings, exportDocxStyle: style },
    })),

  setPomodoroWorkDuration: (duration) =>
    set((state) => ({ settings: { ...state.settings, pomodoroWorkDuration: duration } })),
  setPomodoroShortBreakDuration: (duration) =>
    set((state) => ({ settings: { ...state.settings, pomodoroShortBreakDuration: duration } })),
  setPomodoroLongBreakDuration: (duration) =>
    set((state) => ({ settings: { ...state.settings, pomodoroLongBreakDuration: duration } })),
  setPomodoroSessionsUntilLongBreak: (sessions) =>
    set((state) => ({ settings: { ...state.settings, pomodoroSessionsUntilLongBreak: sessions } })),

  togglePinnedFile: (path) =>
    set((state) => {
      const isPinned = state.settings.pinnedFiles.includes(path);
      const nextPinned = isPinned
        ? state.settings.pinnedFiles.filter((p) => p !== path)
        : [...state.settings.pinnedFiles, path];
      return { settings: { ...state.settings, pinnedFiles: nextPinned } };
    }),

  setTypingSound: (sound: AppSettings["typingSound"]) =>
    set((state) => ({ settings: { ...state.settings, typingSound: sound } })),
  setAmbientSound: (sound: AppSettings["ambientSound"]) =>
    set((state) => ({ settings: { ...state.settings, ambientSound: sound } })),
  setTypingVolume: (volume: number) =>
    set((state) => ({ settings: { ...state.settings, typingVolume: volume } })),
  setAmbientVolume: (volume: number) =>
    set((state) => ({ settings: { ...state.settings, ambientVolume: volume } })),

  setDistractionFreeBackground: (bg: DistractionFreeBackground) =>
    set((state) => ({ settings: { ...state.settings, distractionFreeBackground: bg } })),

  setDistractionFreeFontSize: (size: number) =>
    set((state) => ({
      settings: {
        ...state.settings,
        distractionFreeFontSize: Math.max(14, Math.min(36, size)),
      },
    })),
  setDistractionFreeWidth: (width: number) =>
    set((state) => ({
      settings: {
        ...state.settings,
        distractionFreeWidth: Math.max(500, Math.min(1200, width)),
      },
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
  syncSettings: (settings) =>
    set((state) => ({
      settings: { ...state.settings, ...settings },
    })),

  // Sidebar
  sidebarOpen: false,
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setSidebarWidth: (width) =>
    set((state) => ({
      settings: {
        ...state.settings,
        sidebarWidth: Math.max(160, Math.min(600, width)),
      },
    })),
  setSidebarFileView: (view) =>
    set((state) => ({
      settings: { ...state.settings, sidebarFileView: view },
    })),
  sidebarActiveTab: "files",
  setSidebarActiveTab: (tab) => set({ sidebarActiveTab: tab }),

  // File system
  currentFolder: null,
  setCurrentFolder: (path) => set({ currentFolder: path }),
  fileTree: [],
  setFileTree: (tree) => set({ fileTree: tree }),

  // Binder Project
  activeProjectDir: null,
  projectManifest: null,
  openProject: async (dir, manifest) => {
    set({ activeProjectDir: dir, projectManifest: manifest });
  },
  reorderFileTree: (parentPath, fromIndex, toIndex) => {
    set((state) => {
      if (parentPath === null) {
        // Reorder root-level entries
        const newTree = [...state.fileTree];
        const [moved] = newTree.splice(fromIndex, 1);
        if (!moved) return state;
        newTree.splice(toIndex, 0, moved);
        return { fileTree: newTree };
      }
      // Reorder within a subdirectory
      const reorderIn = (entries: FileEntry[]): FileEntry[] =>
        entries.map((entry) => {
          if (entry.path === parentPath && entry.children) {
            const newChildren = [...entry.children];
            const [moved] = newChildren.splice(fromIndex, 1);
            if (!moved) return entry;
            newChildren.splice(toIndex, 0, moved);
            return { ...entry, children: newChildren };
          }
          if (entry.isDirectory && entry.children) {
            return { ...entry, children: reorderIn(entry.children) };
          }
          return entry;
        });
      return { fileTree: reorderIn(state.fileTree) };
    });
  },

  // ── Tabs ──────────────────────────────────────────────
  tabs: [],
  activeTabId: null,

  switchTab: (tabId) => {
    const tab = get().tabs.find((t) => t.id === tabId);
    if (!tab) return;
    set({
      activeTabId: tabId,
      // Sync derived fields for backward compatibility
      currentFile: tab.path,
      fileContent: tab.content,
      isUnsaved: tab.isUnsaved,
      documentTitle: tab.title,
    });
  },

  closeTab: (tabId) => {
    const state = get();
    const idx = state.tabs.findIndex((t) => t.id === tabId);
    if (idx === -1) return;

    const newTabs = state.tabs.filter((t) => t.id !== tabId);

    if (newTabs.length === 0) {
      // No tabs left — go back to start screen
      set({
        tabs: [],
        activeTabId: null,
        currentFile: null,
        fileContent: null,
        isUnsaved: false,
        documentTitle: "Lettera",
      });
      return;
    }

    // If closing the active tab, switch to adjacent
    if (state.activeTabId === tabId) {
      const newIdx = Math.min(idx, newTabs.length - 1);
      const newActive = newTabs[newIdx]!;
      set({
        tabs: newTabs,
        activeTabId: newActive.id,
        currentFile: newActive.path,
        fileContent: newActive.content,
        isUnsaved: newActive.isUnsaved,
        documentTitle: newActive.title,
      });
    } else {
      set({ tabs: newTabs });
    }
  },

  safeCloseTab: async (tabId) => {
    const tab = get().tabs.find((t) => t.id === tabId);
    if (!tab) return;
    if (tab.isUnsaved) {
      try {
        const { ask } = await import("@tauri-apps/plugin-dialog");
        const discard = await ask(
          "This tab has unsaved changes. Close anyway?",
          { title: "Lettera", kind: "warning", okLabel: "Discard", cancelLabel: "Cancel" },
        );
        if (!discard) return;
      } catch {
        // Dev mode without Tauri — close anyway
      }
    }
    get().closeTab(tabId);
  },

  closeOtherTabs: (tabId) => {
    const tab = get().tabs.find((t) => t.id === tabId);
    if (!tab) return;
    set({
      tabs: [tab],
      activeTabId: tab.id,
      currentFile: tab.path,
      fileContent: tab.content,
      isUnsaved: tab.isUnsaved,
      documentTitle: tab.title,
    });
  },

  reorderTabs: (fromIndex, toIndex) => {
    set((state) => {
      const newTabs = [...state.tabs];
      const [moved] = newTabs.splice(fromIndex, 1);
      if (!moved) return state;
      newTabs.splice(toIndex, 0, moved);
      return { tabs: newTabs };
    });
  },

  // ── Derived from active tab (backward-compatible) ─────
  currentFile: null,
  setCurrentFile: (path) => {
    if (path === null) {
      set({ currentFile: null });
      return;
    }
    set((state) => ({
      currentFile: path,
      ...updateActiveTab(state, { path }),
    }));
  },

  fileContent: null,
  setFileContent: (content) =>
    set((state) => ({
      fileContent: content,
      ...updateActiveTab(state, { content: content ?? "" }),
    })),

  isUnsaved: false,
  setUnsaved: (unsaved) =>
    set((state) => ({
      isUnsaved: unsaved,
      ...updateActiveTab(state, { isUnsaved: unsaved }),
    })),

  // Editor reference
  editor: null,
  setEditor: (editor) => set({ editor }),

  // File operations — tab-aware
  openFile: async (path: string) => {
    // If a tab for this path already exists, switch to it
    const existing = get().tabs.find((t) => t.path === path);
    if (existing) {
      get().switchTab(existing.id);
      return;
    }

    const name = getFileName(path);
    const folderPath = getFolderPath(path);
    const title = stripExtension(name);

    try {
      // Register the file's parent directory as trusted before any fs access.
      // This is required by the Rust TRUSTED_SCOPES security system.
      await registerTrustedScope(folderPath);

      let content: string;

      if (isImageFile(name)) {
        // Image files: load as base64 data URI with sentinel prefix
        try {
          const dataUri = await readImageBase64(path);
          content = `__IMAGE__:${dataUri}`;
        } catch {
          content = "__IMAGE_ERROR__";
        }
      } else {
        // Text files: read as string
        const raw = await readFile(path);

        // Check for Card Mode frontmatter BEFORE converting to HTML
        const { isCardModeDocument } = await import("@/components/card-mode/useCardDocument");

        if (isCardModeDocument(raw)) {
          // Store raw markdown — CardModeView will parse it
          const newTab: Tab = {
            id: generateTabId(),
            path,
            content: raw,
            title: stripExtension(getFileName(path)),
            isUnsaved: false,
            isCardMode: true,
          };
          set((s) => ({
            tabs: [...s.tabs, newTab],
            activeTabId: newTab.id,
            currentFile: path,
          }));
          get().addRecentFile({
            name: getFileName(path),
            path,
            folderPath: getFolderPath(path),
            lastOpened: new Date().toISOString(),
          });
          return;
        }

        // Normal markdown/text: convert to HTML
        const html = isMarkdownContent(raw) ? markdownToHtml(raw) : raw;
        content = resolveImagePaths(html, folderPath);
      }

      const newTab: Tab = {
        id: generateTabId(),
        path,
        content,
        title,
        isUnsaved: false,
      };

      set((state) => ({
        tabs: [...state.tabs, newTab],
        activeTabId: newTab.id,
        currentFile: path,
        fileContent: content,
        documentTitle: title,
        isUnsaved: false,
      }));

      get().addRecentFile({
        name,
        path,
        folderPath,
        lastOpened: new Date().toISOString(),
      });

      // Auto-open project folder in sidebar when a file belongs to a Lettera project
      if (!get().currentFolder) {
        try {
          const { findProjectRoot } = await import("@/lib/binder");
          const { readDirectory } = await import("@/lib/tauri");
          const project = await findProjectRoot(folderPath);
          if (project) {
            const tree = await readDirectory(project.dir);
            set({ currentFolder: project.dir });
            get().setFileTree(tree);
            get().openProject(project.dir, project.manifest);
            get().setSidebarOpen(true);
          }
        } catch {
          // Not a project or detection failed — that's fine
        }
      }
    } catch (err) {
      console.error("Failed to open file:", err);
    }
  },

  newFile: () => {
    const newTab: Tab = {
      id: generateTabId(),
      path: NEW_FILE,
      content: "",
      title: "Untitled",
      isUnsaved: false,
    };

    set((state) => ({
      tabs: [...state.tabs, newTab],
      activeTabId: newTab.id,
      currentFile: NEW_FILE,
      fileContent: "",
      documentTitle: "Untitled",
      isUnsaved: false,
    }));
  },

  // Document title (derived from active tab)
  documentTitle: "Lettera",
  setDocumentTitle: (title) =>
    set((state) => ({
      documentTitle: title,
      ...updateActiveTab(state, { title }),
    })),

  // Settings dialog
  settingsOpen: false,
  setSettingsOpen: (open) => set({ settingsOpen: open }),
  openSettingsWindow: async () => {
    try {
      const { WebviewWindow } = await import("@tauri-apps/api/webviewWindow");
      const label = "settings";
      const existing = await WebviewWindow.getByLabel(label);
      
      if (existing) {
        await existing.setFocus();
      } else {
        const { LogicalPosition } = await import("@tauri-apps/api/dpi");
        new WebviewWindow(label, {
          url: "index.html",
          title: i18n.t("settings.title", "Settings"),
          width: 700,
          height: 550,
          resizable: true,
          decorations: true,
          center: true,
          alwaysOnTop: true,
          hiddenTitle: true,
          titleBarStyle: "overlay",
          trafficLightPosition: new LogicalPosition(14, 16),
        });
      }
    } catch (err) {
      console.error("Failed to open settings window:", err);
      // Fallback to inline dialog if window creation fails
      set({ settingsOpen: true });
    }
  },

  windowLabel: "main", // Default, will be updated in main.tsx

  // Keyboard shortcuts panel
  shortcutsOpen: false,
  setShortcutsOpen: (open) => set({ shortcutsOpen: open }),

  // Keybindings
  keybindings: {},
  setKeybindings: (keybindings) => set({ keybindings }),
  updateKeybinding: (actionId, combo) =>
    set((state) => ({
      keybindings: { ...state.keybindings, [actionId]: combo },
    })),
  resetKeybinding: (actionId) =>
    set((state) => {
      const next = { ...state.keybindings };
      delete next[actionId];
      return { keybindings: next };
    }),
  resetAllKeybindings: () => set({ keybindings: {} }),

  // Snippets
  snippets: [],
  setSnippets: (snippets) => set({ snippets }),
  addSnippet: (snippet) =>
    set((state) => ({ snippets: [...state.snippets, snippet] })),
  updateSnippet: (id, patch) =>
    set((state) => ({
      snippets: state.snippets.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    })),
  removeSnippet: (id) =>
    set((state) => ({
      snippets: state.snippets.filter((s) => s.id !== id),
    })),

  // Writing statistics
  writingStats: { daily: [], monthly: [], longestStreak: 0 },
  setWritingStats: (stats) => set({ writingStats: stats }),
  updateWritingStats: (updater) =>
    set((state) => {
      const next = updater(state.writingStats);
      if (next === state.writingStats) return state;
      return { writingStats: next };
    }),

  // Save state indicator
  saveState: "idle",
  setSaveState: (state) => set({ saveState: state }),

  // Import state
  importState: "idle",
  setImportState: (state) => set({ importState: state }),

  // Writing modes
  typewriterMode: false,
  toggleTypewriterMode: () => set((state) => ({ typewriterMode: !state.typewriterMode })),
  setTypewriterPosition: (position) =>
    set((state) => ({
      settings: {
        ...state.settings,
        typewriterPosition: Math.max(0, Math.min(1, position)),
      },
    })),
  setTypewriterScrollOnClick: (enabled) =>
    set((state) => ({
      settings: { ...state.settings, typewriterScrollOnClick: enabled },
    })),
  setFocusModeOpacity: (opacity) =>
    set((state) => ({
      settings: {
        ...state.settings,
        focusModeOpacity: Math.max(0, Math.min(1, opacity)),
      },
    })),
  focusMode: false,
  toggleFocusMode: () => set((state) => ({
    focusMode: !state.focusMode,
    dialogueFocus: false,
    distractionFree: false, // focus e distraction-free si escludono
  })),
  dialogueFocus: false,
  toggleDialogueFocus: () => set((state) => ({
    dialogueFocus: !state.dialogueFocus,
    focusMode: false,
    distractionFree: false,
  })),
  distractionFree: false,
  toggleDistractionFree: () => set((state) => {
    const next = !state.distractionFree;
    if (next) return { distractionFree: true, focusMode: false, dialogueFocus: false, sidebarOpen: false };
    return { distractionFree: false };
  }),
  setWritingMode: (mode) => set(() => {
    if (mode === "focus") return { focusMode: true, dialogueFocus: false, distractionFree: false };
    if (mode === "dialogue") return { focusMode: false, dialogueFocus: true, distractionFree: false };
    if (mode === "distraction") return { focusMode: false, dialogueFocus: false, distractionFree: true, sidebarOpen: false };
    return { focusMode: false, dialogueFocus: false, distractionFree: false };
  }),

  // Card Mode
  activeCardSettings: null,
  setActiveCardSettings: (settings) => set({ activeCardSettings: settings }),
  toggleCardMode: (editor) => {
    const { tabs, activeTabId } = get();
    if (!activeTabId) return;
    const tab = tabs.find((t) => t.id === activeTabId);
    if (!tab) return;

    // Lazy imports to avoid circular dependency
    const load = () => import("@/components/card-mode/useCardDocument");

    if (tab.isCardMode) {
      // Exit card mode
      load().then(({ parseCardDocument, cardSlidesToHtml }) => {
        const doc = parseCardDocument(tab.content);
        const html = cardSlidesToHtml(doc.slides);
        set((s) => ({
          tabs: s.tabs.map((t) =>
            t.id === activeTabId ? { ...t, content: html, isCardMode: false, isUnsaved: true } : t
          ),
          fileContent: s.activeTabId === activeTabId ? html : s.fileContent,
          activeCardSettings: null,
        }));
        if (editor) editor.commands.setContent(html);
      });
    } else {
      // Enter card mode
      Promise.all([load(), import("@/components/card-mode/types")]).then(
        ([{ serializeCardDocument, buildCardDocumentFromHtmlByParagraphs }, { DEFAULT_CARD_SETTINGS }]) => {
          const html = editor ? editor.getHTML() : tab.content;
          // Smart split by paragraphs based on card space
          const doc = buildCardDocumentFromHtmlByParagraphs(html, DEFAULT_CARD_SETTINGS);
          const raw = serializeCardDocument(doc);
          set((s) => ({
            tabs: s.tabs.map((t) =>
              t.id === activeTabId ? { ...t, content: raw, isCardMode: true } : t
            ),
            fileContent: s.activeTabId === activeTabId ? raw : s.fileContent,
            activeCardSettings: DEFAULT_CARD_SETTINGS,
          }));
        }
      );
    }
  },
  cardPresets: [],
  addCardPreset: (preset) => set((s) => ({ cardPresets: [...s.cardPresets, preset] })),
  removeCardPreset: (id) => set((s) => ({ cardPresets: s.cardPresets.filter((p) => p.id !== id) })),
  updateCardPreset: (id, updates) => set((s) => ({
    cardPresets: s.cardPresets.map((p) => p.id === id ? { ...p, ...updates } : p),
  })),

  // Compile Dialog
  compileDialogOpen: false,
  setCompileDialogOpen: (open) => set({ compileDialogOpen: open }),
})));
