import { useState } from "react";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { useAppStore } from "@/stores/app-store";
import { FilePlus, FolderOpen, FileText, Clock, LayoutTemplate, CloudCog, FileUp } from "lucide-react";
import { TemplateSelector } from "@/components/editor/TemplateSelector";
import { markdownToHtml } from "@/lib/markdown";
import { importFile } from "@/lib/import";
import { toast } from "sonner";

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
  const setImportState = useAppStore((s) => s.setImportState);

  const handleImportFile = async () => {
    try {
      const { open } = await import("@tauri-apps/plugin-dialog");
      const selected = await open({
        multiple: false,
        filters: [
          {
            name: t("dialog.importFormats"),
            extensions: ["docx", "rtf", "odt", "html", "htm", "txt"],
          },
          { name: t("dialog.allFiles"), extensions: ["*"] },
        ],
        title: t("import.dialogTitle"),
      });

      if (!selected) return;

      setImportState("importing");

      try {
        const result = await importFile(selected as string);
        const html = markdownToHtml(result.markdown);

        newFile();
        const state = useAppStore.getState();
        state.setFileContent(html);
        state.setDocumentTitle(result.title);

        if (result.warnings.length > 0) {
          toast.warning(
            t("import.warnings", { list: result.warnings.join(", ") }),
            { duration: 8000 }
          );
        } else {
          toast.success(t("import.success"), { duration: 3000 });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg === "FILE_TOO_LARGE") {
          toast.error(t("import.fileTooLarge"));
        } else if (msg === "UNSUPPORTED_FORMAT") {
          toast.error(t("import.unsupportedFormat"));
        } else {
          toast.error(t("import.error"));
          console.error("Import failed:", err);
        }
      } finally {
        setImportState("idle");
      }
    } catch {
      // Dev mode fallback
    }
  };

  const handleNewDocument = () => {
    newFile();
  };

  const handleOpenFile = async () => {
    try {
      const { open } = await import("@tauri-apps/plugin-dialog");
      const selected = await open({
        multiple: false,
        filters: [
          { name: t("dialog.markdown"), extensions: ["md", "mdx", "markdown", "txt"] },
          { name: t("dialog.allFiles"), extensions: ["*"] },
        ],
      });
      if (selected) {
        await openFile(selected as string);
      }
    } catch {
      // Dev mode fallback
      handleNewDocument();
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

  const handleRecentFile = (path: string) => {
    openFile(path);
  };

  const handleTemplateSelect = (markdown: string) => {
    // Create a new tab, then populate it with template content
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
    { icon: FilePlus, label: t("start.newDocument"), onClick: handleNewDocument },
    { icon: LayoutTemplate, label: t("start.fromTemplate"), onClick: () => setTemplateOpen(true) },
    { icon: FileText, label: t("start.openFile"), onClick: handleOpenFile },
    { icon: FileUp, label: t("start.importFile"), onClick: handleImportFile },
    { icon: FolderOpen, label: t("start.openFolder"), onClick: handleOpenFolder },
  ];

  return (
    <div className="flex-1 flex items-center justify-center pb-16">
      <div className="max-w-lg w-full px-8">
        {/* App name */}
        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05, type: "spring", stiffness: 300, damping: 30 }}
          className="text-2xl font-serif font-light text-foreground text-center mb-10 tracking-wide"
        >
          Lettera
        </motion.h1>

        {/* Action cards */}
        <div className="flex gap-4 mb-10">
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
              className="flex-1 flex flex-col items-center gap-3 py-6 px-5 rounded-xl border border-border bg-background hover:bg-background-secondary hover:border-foreground/10 transition-colors group"
            >
              <action.icon
                size={24}
                strokeWidth={1.5}
                className="text-foreground-secondary group-hover:text-foreground transition-colors"
              />
              <span className="text-sm text-foreground-secondary group-hover:text-foreground transition-colors">
                {action.label}
              </span>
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
            <div className="flex items-center gap-1.5 mb-3">
              <Clock size={12} className="text-foreground-secondary/50" />
              <span className="text-xs text-foreground-secondary/50 uppercase tracking-wider">
                {t("start.recent")}
              </span>
            </div>
            <div className="space-y-0.5">
              {recentFiles.map((file) => (
                <button
                  key={file.path}
                  onClick={() => handleRecentFile(file.path)}
                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left hover:bg-foreground/5 transition-colors group"
                >
                  <FileText
                    size={14}
                    className="text-foreground-secondary/40 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-foreground truncate">
                      {file.name}
                    </p>
                    <p className="text-[10px] text-foreground-secondary/50 truncate">
                      {file.folderPath}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </div>

      <TemplateSelector
        visible={templateOpen}
        onClose={() => setTemplateOpen(false)}
        onSelect={handleTemplateSelect}
      />

      {/* Sync folder prompt — shown when no sync folder is configured */}
      {!syncFolder && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="absolute bottom-8 left-0 right-0 text-center"
        >
          <button
            onClick={handleImportSync}
            className="inline-flex items-center gap-1.5 text-xs text-foreground-secondary/40 hover:text-foreground-secondary transition-colors"
          >
            <CloudCog size={12} />
            {t("start.syncPrompt")}
          </button>
        </motion.div>
      )}
    </div>
  );
}
