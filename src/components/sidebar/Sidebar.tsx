import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { useAppStore } from "@/stores/app-store";
import { FileTree } from "./FileTree";
import { SearchFilter } from "./SearchFilter";
import { DocumentOutline } from "./DocumentOutline";
import { StatsPanel } from "./StatsPanel";
import { CardSettingsPanel } from "@/components/card-mode/CardSettingsPanel";
import { FolderOpen, Files, ListTree, BarChart3, FolderSearch } from "lucide-react";
import { cn } from "@/lib/utils";
import type { FileEntry } from "@/stores/app-store";
import type { LucideIcon } from "lucide-react";

type SidebarTab = "files" | "outline" | "stats";

const SIDEBAR_TABS: { key: SidebarTab; labelKey: string; icon: LucideIcon }[] = [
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
  const isCardMode = useAppStore((s) =>
    s.tabs.find((t) => t.id === s.activeTabId)?.isCardMode ?? false
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<SidebarTab>("files");

  const handleOpenFolder = async () => {
    try {
      const { open } = await import("@tauri-apps/plugin-dialog");
      const { readDirectory } = await import("@/lib/tauri");
      const selected = await open({ directory: true });
      if (selected) {
        setCurrentFolder(selected as string);
        const tree = await readDirectory(selected as string);
        setFileTree(tree);
      }
    } catch {
      // Dev mode fallback
    }
  };

  const filteredTree = useMemo(() => {
    if (!searchQuery.trim()) return fileTree;
    return filterTree(fileTree, searchQuery.toLowerCase());
  }, [fileTree, searchQuery]);

  const showOutline = activeTab === "outline" && editor && hasOpenTabs;

  if (isCardMode) {
    return (
      <motion.div
        animate={{ width: sidebarOpen ? 260 : 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className="sidebar-container shrink-0 overflow-hidden border-r border-border"
        style={{ backgroundColor: "var(--sidebar)" }}
      >
        <div className="flex flex-col h-full w-[260px]">
          <CardSettingsPanel />
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      animate={{ width: sidebarOpen ? 260 : 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className="sidebar-container shrink-0 overflow-hidden border-r border-border"
      style={{ backgroundColor: "var(--sidebar)" }}
    >
      <div className="flex flex-col h-full w-[260px]">
        {/* Tab switcher */}
        {(currentFolder || hasOpenTabs) && (
          <div className="flex items-center gap-0.5 px-2 pt-2 pb-1">
            {SIDEBAR_TABS.map(({ key, labelKey, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setActiveTab(key)}
                className={cn(
                  "flex items-center gap-1 px-2 py-1 rounded-md text-[11px] transition-colors",
                  activeTab === key
                    ? "bg-foreground/10 text-foreground"
                    : "text-muted-foreground/50 hover:text-muted-foreground"
                )}
              >
                <Icon size={12} />
                {t(labelKey)}
              </button>
            ))}
          </div>
        )}

        {/* Content — open folder prompt takes priority when no folder/tabs */}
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
        ) : currentFolder ? (
          <>
            <SearchFilter value={searchQuery} onChange={setSearchQuery} />
            <div className="flex-1 overflow-y-auto scrollbar-auto-hide px-1 pb-2">
              <FileTree entries={filteredTree} depth={0} />
            </div>
          </>
        ) : null}
      </div>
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
