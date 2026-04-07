import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { useAppStore } from "@/stores/app-store";
import { FileTree, FileCardList } from "./FileTree";
import { SearchFilter } from "./SearchFilter";
import { DocumentOutline } from "./DocumentOutline";
import { StatsPanel } from "./StatsPanel";
import { FolderOpen, Files, ListTree, BarChart3, LayoutTemplate, Pin, BookOpen, List, LayoutList } from "lucide-react";
import { cn } from "@/lib/utils";
import type { FileEntry } from "@/stores/app-store";
import type { LucideIcon } from "lucide-react";
import { CardSettingsPanel } from "@/components/card-mode/CardSettingsPanel";
import { getFileName } from "@/lib/path-utils";

function PinnedSection() {
  const { t } = useTranslation();
  const pinnedFiles = useAppStore((s) => s.settings.pinnedFiles);
  const openFile = useAppStore((s) => s.openFile);
  const currentFile = useAppStore((s) => s.currentFile);

  if (pinnedFiles.length === 0) return null;

  return (
    <div className="px-2 mb-4 shrink-0">
      <h3 className="flex items-center gap-1.5 px-2 mb-1.5 text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-wider">
        <Pin size={10} className="rotate-45" />
        {t("sidebar.pinned", "Pinned")}
      </h3>
      <div className="space-y-0.5">
        {pinnedFiles.map((path) => (
          <button
            key={path}
            onClick={() => openFile(path)}
            className={cn(
              "w-full px-2 py-1 rounded-md text-[11px] transition-colors text-left truncate block",
              currentFile === path
                ? "bg-primary/10 text-primary font-medium"
                : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
            )}
            title={path}
          >
            {getFileName(path)}
          </button>
        ))}
      </div>
    </div>
  );
}

const SIDEBAR_TABS: { key: "files" | "outline" | "stats" | "card"; labelKey: string; icon: LucideIcon }[] = [
  { key: "files", labelKey: "sidebar.files", icon: Files },
  { key: "outline", labelKey: "sidebar.outline", icon: ListTree },
  { key: "stats", labelKey: "sidebar.stats", icon: BarChart3 },
];

export function Sidebar() {
  const { t } = useTranslation();
  const sidebarOpen = useAppStore((s) => s.sidebarOpen);
  const fileTree = useAppStore((s) => s.fileTree);
  const currentFolder = useAppStore((s) => s.currentFolder);
  const setCurrentFolder = useAppStore((s) => s.setCurrentFolder);
  const setFileTree = useAppStore((s) => s.setFileTree);
  const editor = useAppStore((s) => s.editor);
  const hasOpenTabs = useAppStore((s) => s.tabs.length > 0);
  const activeTabId = useAppStore((s) => s.activeTabId);
  const isCardMode = useAppStore((s) => s.tabs.find(t => t.id === activeTabId)?.isCardMode ?? false);
  const activeCardSettings = useAppStore((s) => s.activeCardSettings);
  const setActiveCardSettings = useAppStore((s) => s.setActiveCardSettings);
  const activeProjectDir = useAppStore((s) => s.activeProjectDir);

  // Global sidebar tab state
  const activeTab = useAppStore((s) => s.sidebarActiveTab);
  const setActiveTab = useAppStore((s) => s.setSidebarActiveTab);

  const sidebarWidth = useAppStore((s) => s.settings.sidebarWidth);
  const setSidebarWidth = useAppStore((s) => s.setSidebarWidth);
  const fileView = useAppStore((s) => s.settings.sidebarFileView);
  const setSidebarFileView = useAppStore((s) => s.setSidebarFileView);
  const DEFAULT_SIDEBAR_WIDTH = 260;
  const isResizing = useRef(false);

  const handleResizeStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isResizing.current = true;

    const onMouseMove = (e: MouseEvent) => {
      if (!isResizing.current) return;
      const maxWidth = window.innerWidth * 0.3;
      const newWidth = Math.max(160, Math.min(maxWidth, e.clientX));
      setSidebarWidth(newWidth);
    };

    const onMouseUp = () => {
      isResizing.current = false;
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    };

    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  }, [setSidebarWidth]);

  const handleResizeDoubleClick = useCallback(() => {
    setSidebarWidth(DEFAULT_SIDEBAR_WIDTH);
  }, [setSidebarWidth]);

  const [searchQuery, setSearchQuery] = useState("");

  const handleOpenFolder = async () => {
    try {
      const { open } = await import("@tauri-apps/plugin-dialog");
      const { readDirectory } = await import("@/lib/tauri");
      const selected = await open({ directory: true });
      if (selected) {
        setCurrentFolder(selected as string);
        const tree = await readDirectory(selected as string);
        setFileTree(tree);
        // Auto-detect Binder project
        try {
          const { loadProjectManifest } = await import("@/lib/binder");
          const manifest = await loadProjectManifest(selected as string);
          if (manifest) {
            useAppStore.getState().openProject(selected as string, manifest);
          }
        } catch {
          // Not a Binder project — that's fine
        }
      }
    } catch {
      // Dev mode fallback
    }
  };

  const filteredTree = useMemo(() => {
    if (!searchQuery.trim()) return fileTree;
    return filterTree(fileTree, searchQuery.toLowerCase());
  }, [fileTree, searchQuery]);

  // Auto-switch to card tab when entering Card Mode
  useEffect(() => {
    if (isCardMode) {
      setActiveTab("card");
    }
  }, [isCardMode, setActiveTab]);

  // Reset to files tab when exiting Card Mode
  useEffect(() => {
    if (!isCardMode && activeTab === "card") {
      setActiveTab("files");
    }
  }, [isCardMode, activeTab, setActiveTab]);

  const showOutline = activeTab === "outline" && editor && hasOpenTabs;

  const tabsToRender = useMemo(() => {
    const tabs = [...SIDEBAR_TABS];
    if (isCardMode) {
      tabs.splice(1, 0, { key: "card", labelKey: "sidebar.cardSettings", icon: LayoutTemplate });
    }
    return tabs;
  }, [isCardMode]);

  return (
    <motion.div
      animate={{ width: sidebarOpen ? sidebarWidth : 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className="sidebar-container relative shrink-0 overflow-hidden"
      style={{ backgroundColor: "var(--sidebar)", boxShadow: "1px 0 0 var(--border)" }}
    >
      <div className="flex flex-col h-full" style={{ width: `${sidebarWidth}px` }}>
        {/* Tab switcher */}
        {(currentFolder || hasOpenTabs) && (
          <div className="flex items-center gap-0.5 px-2 pt-2 pb-1 overflow-x-auto scrollbar-none">
            {tabsToRender.map(({ key, labelKey, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setActiveTab(key)}
                className={cn(
                  "flex items-center gap-1 px-2 py-1 rounded-md text-[11px] transition-colors shrink-0",
                  activeTab === key
                    ? "bg-foreground/5 text-foreground"
                    : "text-muted-foreground/50 hover:text-muted-foreground"
                )}
              >
                <Icon size={12} />
                {t(labelKey, key === "card" ? { defaultValue: "Card Mode" } : undefined)}
              </button>
            ))}

            {/* Card/Tree view toggle — only in Files tab with a folder open */}
            {activeTab === "files" && currentFolder && (
              <button
                onClick={() => setSidebarFileView(fileView === "tree" ? "card" : "tree")}
                className="ml-auto p-1 rounded-md text-muted-foreground/50 hover:text-muted-foreground hover:bg-foreground/5 transition-colors shrink-0"
                title={t(fileView === "tree" ? "sidebar.cardView" : "sidebar.treeView")}
              >
                {fileView === "tree" ? <LayoutList size={13} /> : <List size={13} />}
              </button>
            )}
          </div>
        )}

        {/* Content */}
        {!currentFolder && !hasOpenTabs ? (
          <div className="flex-1 flex flex-col items-center justify-center px-4">
            <button
              onClick={handleOpenFolder}
              className="flex flex-col items-center gap-2 px-4 py-3 rounded-lg text-muted-foreground hover:text-foreground hover:bg-foreground/5 transition-colors cursor-pointer"
            >
              <FolderOpen size={32} strokeWidth={1.5} className="opacity-50" />
              <span className="text-xs text-center opacity-70">
                {t("sidebar.openFolder")}
              </span>
            </button>
          </div>
        ) : activeTab === "stats" ? (
          <StatsPanel />
        ) : activeTab === "card" && isCardMode ? (
          <div className="flex-1 overflow-y-auto scrollbar-auto-hide">
            {activeCardSettings ? (
              <CardSettingsPanel
                settings={activeCardSettings}
                onChange={setActiveCardSettings}
              />
            ) : (
              <div className="flex items-center justify-center h-full text-xs text-muted-foreground opacity-50">
                {t("common.loading", "Loading...")}
              </div>
            )}
          </div>
        ) : activeTab === "outline" ? (
          showOutline ? (
            <div className="flex-1 overflow-y-auto scrollbar-auto-hide px-1 pb-2">
              <DocumentOutline editor={editor} />
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground gap-2 px-4">
              <ListTree size={32} strokeWidth={1.5} className="opacity-40" />
              <p className="text-xs text-center opacity-60">
                {t("sidebar.noOutline")}
              </p>
            </div>
          )
        ) : activeTab === "files" && currentFolder ? (
          <div className="flex-1 flex flex-col min-h-0">
            <SearchFilter value={searchQuery} onChange={setSearchQuery} />
            <div className="flex-1 overflow-y-auto scrollbar-auto-hide px-1 pb-2">
              <PinnedSection />
              {fileView === "card" ? (
                <FileCardList entries={filteredTree} depth={0} />
              ) : (
                <FileTree entries={filteredTree} depth={0} />
              )}
            </div>
          </div>
        ) : activeTab === "files" && !currentFolder ? (
          <div className="flex-1 flex flex-col items-center justify-center px-4">
            <button
              onClick={handleOpenFolder}
              className="flex flex-col items-center gap-2 px-4 py-3 rounded-lg text-muted-foreground hover:text-foreground hover:bg-foreground/5 transition-colors cursor-pointer"
            >
              <FolderOpen size={32} strokeWidth={1.5} className="opacity-50" />
              <span className="text-xs text-center opacity-70">
                {t("sidebar.openFolder")}
              </span>
            </button>
          </div>
        ) : null}

        {/* Compile button — only when a Binder project is open */}
        {activeProjectDir && (
          <div className="px-2 py-2 shrink-0" style={{ borderTop: "1px solid var(--border)" }}>
            <button
              onClick={() => useAppStore.getState().setCompileDialogOpen(true)}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-foreground/5 transition-colors"
            >
              <BookOpen size={14} className="opacity-60" />
              {t("compile.title", "Compila Progetto")}
            </button>
          </div>
        )}
      </div>

      {/* Resize handle */}
      {sidebarOpen && (
        <div
          className="absolute right-0 top-0 h-full w-1 cursor-col-resize hover:bg-primary/20 transition-colors z-10"
          onMouseDown={handleResizeStart}
          onDoubleClick={handleResizeDoubleClick}
        />
      )}
    </motion.div>
  );
}

function filterTree(entries: FileEntry[], query: string): FileEntry[] {
  const result: FileEntry[] = [];
  for (const entry of entries) {
    if (entry.isDirectory && entry.children) {
      const filteredChildren = filterTree(entry.children, query);
      if (filteredChildren.length > 0) {
        result.push({ ...entry, children: filteredChildren });
      }
    } else if (entry.name.toLowerCase().includes(query)) {
      result.push(entry);
    }
  }
  return result;
}
