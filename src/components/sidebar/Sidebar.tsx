import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { useAppStore } from "@/stores/app-store";
import { FileTree } from "./FileTree";
import { SearchFilter } from "./SearchFilter";
import { DocumentOutline } from "./DocumentOutline";
import { FolderOpen, Files, ListTree } from "lucide-react";
import { cn } from "@/lib/utils";

type SidebarTab = "files" | "outline";

export function Sidebar() {
  const sidebarOpen = useAppStore((s) => s.sidebarOpen);
  const fileTree = useAppStore((s) => s.fileTree);
  const currentFolder = useAppStore((s) => s.currentFolder);
  const editor = useAppStore((s) => s.editor);
  const currentFile = useAppStore((s) => s.currentFile);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<SidebarTab>("files");

  const filteredTree = useMemo(() => {
    if (!searchQuery.trim()) return fileTree;
    return filterTree(fileTree, searchQuery.toLowerCase());
  }, [fileTree, searchQuery]);

  const showOutline = activeTab === "outline" && editor && currentFile;

  return (
    <motion.div
      animate={{ width: sidebarOpen ? 260 : 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className="sidebar-container shrink-0 overflow-hidden border-r border-border"
      style={{ backgroundColor: "var(--bg-sidebar)" }}
    >
      <div className="flex flex-col h-full w-[260px]">
        {/* Tab switcher */}
        {(currentFolder || currentFile) && (
          <div className="flex items-center gap-0.5 px-2 pt-2 pb-1">
            <button
              onClick={() => setActiveTab("files")}
              className={cn(
                "flex items-center gap-1 px-2 py-1 rounded-md text-[11px] transition-colors",
                activeTab === "files"
                  ? "bg-foreground/10 text-foreground"
                  : "text-foreground-secondary/50 hover:text-foreground-secondary"
              )}
            >
              <Files size={12} />
              Files
            </button>
            <button
              onClick={() => setActiveTab("outline")}
              className={cn(
                "flex items-center gap-1 px-2 py-1 rounded-md text-[11px] transition-colors",
                activeTab === "outline"
                  ? "bg-foreground/10 text-foreground"
                  : "text-foreground-secondary/50 hover:text-foreground-secondary"
              )}
            >
              <ListTree size={12} />
              Outline
            </button>
          </div>
        )}

        {showOutline ? (
          <div className="flex-1 overflow-y-auto scrollbar-auto-hide px-1 pb-2">
            <DocumentOutline editor={editor} />
          </div>
        ) : currentFolder ? (
          <>
            <SearchFilter value={searchQuery} onChange={setSearchQuery} />
            <div className="flex-1 overflow-y-auto scrollbar-auto-hide px-1 pb-2">
              <FileTree entries={filteredTree} depth={0} />
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-foreground-secondary gap-2 px-4">
            <FolderOpen size={32} strokeWidth={1.5} className="opacity-40" />
            <p className="text-xs text-center opacity-60">
              Open a folder to browse files
            </p>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function filterTree(entries: import("@/stores/app-store").FileEntry[], query: string): import("@/stores/app-store").FileEntry[] {
  const result: import("@/stores/app-store").FileEntry[] = [];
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
