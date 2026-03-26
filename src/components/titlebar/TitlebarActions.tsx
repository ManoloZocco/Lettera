import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { PanelLeft, Download, FolderOpen, Loader2 } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { save as saveDialog } from "@tauri-apps/plugin-dialog";
import { writeFile, writeBinaryFile } from "@/lib/tauri";
import { htmlToMarkdown } from "@/lib/markdown";
import { exportHtml, exportPdf, exportDocx } from "@/lib/export";
import { handleOpenOrImportFlow } from "@/lib/import";

interface TitlebarActionsProps {
  side: "left" | "right";
}

export function TitlebarActions({ side }: TitlebarActionsProps) {
  const { t } = useTranslation();
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const hasOpenTabs = useAppStore((s) => s.tabs.length > 0);
  const documentTitle = useAppStore((s) => s.documentTitle);
  const editor = useAppStore((s) => s.editor);
  const importState = useAppStore((s) => s.importState);
  const exportPdfMargins = useAppStore((s) => s.settings.exportPdfMargins);
  const exportPdfFontSizePt = useAppStore((s) => s.settings.exportPdfFontSizePt);
  const exportPdfLineSpacing = useAppStore((s) => s.settings.exportPdfLineSpacing);
  const [exportOpen, setExportOpen] = useState(false);

  const handleExport = async (format: "html" | "pdf" | "docx" | "md") => {
    setExportOpen(false);
    if (!editor) return;

    try {
      switch (format) {
        case "md": {
          const md = htmlToMarkdown(editor.getHTML());
          const path = await saveDialog({
            filters: [{ name: t("dialog.markdown"), extensions: ["md"] }],
            defaultPath: `${documentTitle}.md`,
          });
          if (path) await writeFile(path, md);
          break;
        }
        case "html": {
          const html = exportHtml(editor, documentTitle);
          const path = await saveDialog({
            filters: [{ name: t("dialog.html"), extensions: ["html"] }],
            defaultPath: `${documentTitle}.html`,
          });
          if (path) await writeFile(path, html);
          break;
        }
        case "pdf": {
          await exportPdf(editor, documentTitle, {
            margins: exportPdfMargins,
            fontSizePt: exportPdfFontSizePt,
            lineSpacing: exportPdfLineSpacing,
          });
          break;
        }
        case "docx": {
          const buffer = await exportDocx(editor, documentTitle);
          const path = await saveDialog({
            filters: [
              { name: t("dialog.wordDocument"), extensions: ["docx"] },
            ],
            defaultPath: `${documentTitle}.docx`,
          });
          if (path) await writeBinaryFile(path, buffer);
          break;
        }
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
        className="p-1.5 rounded-md hover:bg-foreground/10 transition-colors text-muted-foreground hover:text-foreground"
        aria-label={t("titlebar.toggleSidebar")}
      >
        <PanelLeft size={16} />
      </button>

      {/* Open/Import button */}
      <button
        onClick={() => handleOpenOrImportFlow(t)}
        disabled={importState === "importing"}
        className="p-1.5 rounded-md hover:bg-foreground/10 transition-colors text-muted-foreground hover:text-foreground disabled:opacity-50"
        aria-label={t("titlebar.openOrImport", "Open / Import file")}
        title={t("titlebar.openOrImport", "Open / Import file")}
      >
        {importState === "importing" ? (
          <Loader2 size={16} className="animate-spin" />
        ) : (
          <FolderOpen size={16} />
        )}
      </button>

      {/* Export menu */}
      {hasOpenTabs && (
        <div className="relative">
          <button
            onClick={() => setExportOpen(!exportOpen)}
            className="p-1.5 rounded-md hover:bg-foreground/10 transition-colors text-muted-foreground hover:text-foreground"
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
                    {
                      label: t("titlebar.exportMarkdown"),
                      format: "md" as const,
                    },
                    {
                      label: t("titlebar.exportHTML"),
                      format: "html" as const,
                    },
                    {
                      label: t("titlebar.exportPDF"),
                      format: "pdf" as const,
                    },
                    {
                      label: t("titlebar.exportWord"),
                      format: "docx" as const,
                    },
                  ].map((item) => (
                    <button
                      key={item.format}
                      onClick={() => handleExport(item.format)}
                      className="w-full text-left px-3 py-1.5 text-xs text-muted-foreground hover:bg-foreground/5 hover:text-foreground transition-colors"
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
    </div>
  );
}
