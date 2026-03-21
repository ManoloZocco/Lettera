import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { PanelLeft, Settings, Download, Upload, Loader2 } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { save as saveDialog, open } from "@tauri-apps/plugin-dialog";
import { writeFile, writeBinaryFile } from "@/lib/tauri";
import { htmlToMarkdown } from "@/lib/markdown";
import { exportHtml, exportPdf, exportDocx } from "@/lib/export";
import { importFile } from "@/lib/import";
import { toast } from "sonner";

interface TitlebarActionsProps {
  side: "left" | "right";
}

export function TitlebarActions({ side }: TitlebarActionsProps) {
  const { t } = useTranslation();
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);
  const hasOpenTabs = useAppStore((s) => s.tabs.length > 0);
  const documentTitle = useAppStore((s) => s.documentTitle);
  const editor = useAppStore((s) => s.editor);
  const [exportOpen, setExportOpen] = useState(false);
  const setImportState = useAppStore((s) => s.setImportState);
  const importState = useAppStore((s) => s.importState);

  const handleImport = async () => {
    try {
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

        const { markdownToHtml } = await import("@/lib/markdown");
        const html = markdownToHtml(result.markdown);

        useAppStore.getState().newFile();
        useAppStore.getState().setFileContent(html);
        useAppStore.getState().setDocumentTitle(result.title);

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
    } catch (err) {
      console.error("Import dialog failed:", err);
    }
  };

  const handleExport = async (format: "html" | "pdf" | "docx" | "md") => {
    setExportOpen(false);
    if (!editor) return;

    try {
      if (format === "md") {
        const md = htmlToMarkdown(editor.getHTML());
        const path = await saveDialog({
          filters: [{ name: t("dialog.markdown"), extensions: ["md"] }],
          defaultPath: `${documentTitle}.md`,
        });
        if (path) await writeFile(path, md);
      } else if (format === "html") {
        const html = exportHtml(editor, documentTitle);
        const path = await saveDialog({
          filters: [{ name: t("dialog.html"), extensions: ["html"] }],
          defaultPath: `${documentTitle}.html`,
        });
        if (path) await writeFile(path, html);
      } else if (format === "pdf") {
        await exportPdf(editor, documentTitle);
      } else if (format === "docx") {
        const buffer = await exportDocx(editor, documentTitle);
        const path = await saveDialog({
          filters: [{ name: t("dialog.wordDocument"), extensions: ["docx"] }],
          defaultPath: `${documentTitle}.docx`,
        });
        if (path) await writeBinaryFile(path, buffer);
      }
    } catch (err) {
      console.error(`Export ${format} failed:`, err);
    }
  };

  return (
    <div
      className={`flex items-center gap-0.5 ${side === "left" ? "pl-2" : "pr-2"}`}
      style={{ WebkitAppRegion: "no-drag" }}
    >
      <button
        onClick={toggleSidebar}
        className="p-1.5 rounded-md hover:bg-foreground/10 transition-colors text-foreground-secondary hover:text-foreground"
        aria-label={t("titlebar.toggleSidebar")}
      >
        <PanelLeft size={16} />
      </button>

      {/* Import button */}
      <button
        onClick={handleImport}
        disabled={importState === "importing"}
        className="p-1.5 rounded-md hover:bg-foreground/10 transition-colors text-foreground-secondary hover:text-foreground disabled:opacity-50"
        aria-label={t("titlebar.import")}
      >
        {importState === "importing" ? (
          <Loader2 size={16} className="animate-spin" />
        ) : (
          <Upload size={16} />
        )}
      </button>

      {/* Export menu */}
      {hasOpenTabs && (
        <div className="relative">
          <button
            onClick={() => setExportOpen(!exportOpen)}
            className="p-1.5 rounded-md hover:bg-foreground/10 transition-colors text-foreground-secondary hover:text-foreground"
            aria-label={t("titlebar.export")}
          >
            <Download size={16} />
          </button>
          <AnimatePresence>
            {exportOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setExportOpen(false)}
                />
                <motion.div
                  initial={{ opacity: 0, y: -4, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.95 }}
                  transition={{ duration: 0.12 }}
                  className="absolute top-full left-0 mt-1 z-50 min-w-[140px] bg-background border border-border rounded-lg shadow-lg py-1"
                >
                  {[
                    { label: t("titlebar.exportMarkdown"), format: "md" as const },
                    { label: t("titlebar.exportHTML"), format: "html" as const },
                    { label: t("titlebar.exportPDF"), format: "pdf" as const },
                    { label: t("titlebar.exportWord"), format: "docx" as const },
                  ].map((item) => (
                    <button
                      key={item.format}
                      onClick={() => handleExport(item.format)}
                      className="w-full text-left px-3 py-1.5 text-xs text-foreground-secondary hover:bg-foreground/5 hover:text-foreground transition-colors"
                    >
                      {item.label}
                    </button>
                  ))}
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      )}

      <button
        onClick={() => setSettingsOpen(true)}
        className="p-1.5 rounded-md hover:bg-foreground/10 transition-colors text-foreground-secondary hover:text-foreground"
        aria-label={t("titlebar.settings")}
      >
        <Settings size={16} />
      </button>
    </div>
  );
}
