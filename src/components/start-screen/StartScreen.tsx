import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { useAppStore } from "@/stores/app-store";
import {
  FilePlus,
  FolderOpen,
  FileText,
  Clock,
  LayoutTemplate,
  Download,
  Search,
  FolderOpenDot,
} from "lucide-react";
import { TemplateSelector } from "@/components/editor/TemplateSelector";
import { markdownToHtml } from "@/lib/markdown";
import { getExtension } from "@/lib/path-utils";

function formatTimeAgo(isoDate: string, t: (key: string, opts?: Record<string, unknown>) => string): string {
  const now = Date.now();
  const then = new Date(isoDate).getTime();
  const diffMs = now - then;
  const diffMin = Math.floor(diffMs / 60_000);
  const diffHrs = Math.floor(diffMs / 3_600_000);
  const diffDays = Math.floor(diffMs / 86_400_000);

  if (diffMin < 1) return t("start.timeAgo.now");
  if (diffMin < 60) return t("start.timeAgo.minutesAgo", { count: diffMin });
  if (diffHrs < 24) return t("start.timeAgo.hoursAgo", { count: diffHrs });
  if (diffDays === 1) return t("start.timeAgo.yesterday");
  if (diffDays < 7) return t("start.timeAgo.daysAgo", { count: diffDays });
  const weeks = Math.floor(diffDays / 7);
  if (weeks === 1) return t("start.timeAgo.weeksAgo", { count: weeks });
  return t("start.timeAgo.weeksAgoPlural", { count: weeks });
}

export function StartScreen() {
  const { t } = useTranslation();
  const recentFiles = useAppStore((s) => s.settings.recentFiles);
  const openFile = useAppStore((s) => s.openFile);
  const newFile = useAppStore((s) => s.newFile);
  const setCurrentFolder = useAppStore((s) => s.setCurrentFolder);
  const setFileTree = useAppStore((s) => s.setFileTree);
  const setSidebarOpen = useAppStore((s) => s.setSidebarOpen);
  const syncFolder = useAppStore((s) => s.settings.syncFolder);
  const setSyncFolder = useAppStore((s) => s.setSyncFolder);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const filteredFiles = useMemo(() => {
    if (!searchQuery.trim()) return recentFiles;
    const q = searchQuery.toLowerCase();
    return recentFiles.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.folderPath.toLowerCase().includes(q),
    );
  }, [recentFiles, searchQuery]);

  const handleOpenFile = async () => {
    try {
      const { handleOpenOrImportFlow } = await import("@/lib/import");
      await handleOpenOrImportFlow(t);
    } catch {
      newFile();
    }
  };

  const handleImportFile = async () => {
    try {
      const { handleOpenOrImportFlow } = await import("@/lib/import");
      await handleOpenOrImportFlow(t);
    } catch {
      // Dev mode fallback
    }
  };

  const handleOpenFolder = async () => {
    try {
      const { open } = await import("@tauri-apps/plugin-dialog");
      const { readDirectory } = await import("@/lib/tauri");
      const selected = await open({ directory: true });
      if (selected) {
        setCurrentFolder(selected as string);
        const tree = await readDirectory(selected as string);
        setFileTree(tree);
        setSidebarOpen(true);
      }
    } catch {
      // Dev mode fallback
    }
  };

  const handleTemplateSelect = (markdown: string) => {
    newFile();
    if (markdown) {
      const html = markdownToHtml(markdown);
      useAppStore.getState().setFileContent(html);
    }
  };

  const handleImportSync = async () => {
    try {
      const { open } = await import("@tauri-apps/plugin-dialog");
      const selected = await open({ directory: true, multiple: false });
      if (selected) {
        setSyncFolder(selected as string);
      }
    } catch (err) {
      console.error("Sync folder picker failed:", err);
    }
  };

  const actions = [
    {
      icon: FilePlus,
      label: t("start.newDocument"),
      desc: t("start.newDocumentDesc"),
      onClick: newFile,
    },
    {
      icon: FolderOpen,
      label: t("start.openFolder"),
      desc: t("start.openFolderDesc"),
      onClick: handleOpenFolder,
    },
    {
      icon: LayoutTemplate,
      label: t("start.fromTemplate"),
      desc: t("start.fromTemplateDesc"),
      onClick: () => setTemplateOpen(true),
    },
    {
      icon: Download,
      label: t("start.import"),
      desc: t("start.importDesc"),
      onClick: handleImportFile,
    },
  ];

  return (
    <div className="flex-1 flex flex-col items-center overflow-y-auto pb-16">
      <div className="max-w-2xl w-full px-8 pt-12">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05, type: "spring", stiffness: 300, damping: 30 }}
          className="mb-8"
        >
          <h1 className="text-3xl font-bold text-foreground mb-1">
            Lettera
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("start.subtitle")}
          </p>
        </motion.div>

        {/* Action cards */}
        <div className="grid grid-cols-4 gap-3 mb-10">
          {actions.map((action, i) => (
            <motion.button
              key={action.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: 0.1 + i * 0.05,
                type: "spring",
                stiffness: 300,
                damping: 30,
              }}
              onClick={action.onClick}
              className="flex flex-col items-start gap-3 p-4 rounded-xl border border-border/60 bg-background hover:border-foreground/20 hover:bg-muted/40 transition-all duration-200 group text-left cursor-pointer"
            >
              <div className="p-2 rounded-lg bg-muted/60">
                <action.icon
                  size={20}
                  strokeWidth={1.5}
                  className="text-foreground/70 group-hover:text-foreground transition-colors"
                />
              </div>
              <div className="text-left">
                <span className="text-sm font-medium text-foreground block">
                  {action.label}
                </span>
                <span className="text-xs text-muted-foreground/60 mt-0.5 leading-tight block">
                  {action.desc}
                </span>
              </div>
            </motion.button>
          ))}
        </div>

        {/* Recent files */}
        {recentFiles.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
          >
            {/* Recent header + search */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Clock size={16} className="text-muted-foreground" />
                <span className="text-sm font-medium text-muted-foreground">
                  {t("start.recent")}
                </span>
              </div>
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t("start.searchPlaceholder")}
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-border/50 bg-muted/40 text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-foreground/20 w-48 transition-all"
                />
              </div>
            </div>

            {/* File list */}
            <div className="space-y-0.5">
              {filteredFiles.map((file) => {
                const ext = getExtension(file.path).toUpperCase();
                return (
                  <button
                    key={file.path}
                    onClick={() => openFile(file.path)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left hover:bg-muted/50 transition-colors cursor-pointer group"
                  >
                    <div className="p-1.5 rounded-md bg-muted/60 shrink-0">
                      <FileText
                        size={16}
                        className="text-foreground/50 group-hover:text-foreground/70 transition-colors"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">
                        {file.name.replace(/\.[^.]+$/, "")}
                      </p>
                      <p className="text-xs text-muted-foreground/50 truncate">
                        {file.folderPath}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {ext && (
                        <span className="px-1.5 py-0.5 rounded text-muted-foreground/70 bg-muted/60 uppercase tracking-wider" style={{ fontSize: "0.6rem" }}>
                          .{ext}
                        </span>
                      )}
                      <span className="text-xs text-muted-foreground/60 whitespace-nowrap">
                        {formatTimeAgo(file.lastOpened, t)}
                      </span>
                    </div>
                  </button>
                );
              })}
              {filteredFiles.length === 0 && searchQuery && (
                <p className="text-xs text-muted-foreground/40 text-center py-4">
                  —
                </p>
              )}
            </div>
          </motion.div>
        )}
      </div>

      <TemplateSelector
        visible={templateOpen}
        onClose={() => setTemplateOpen(false)}
        onSelect={handleTemplateSelect}
      />

      {/* Sync folder prompt */}
      {!syncFolder && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="absolute bottom-8 left-0 right-0 text-center"
        >
          <button
            onClick={handleImportSync}
            className="inline-flex items-center gap-2 text-xs text-muted-foreground/40 hover:text-muted-foreground transition-colors cursor-pointer"
          >
            <FolderOpen size={14} />
            {t("start.syncPrompt")}
          </button>
        </motion.div>
      )}
    </div>
  );
}
