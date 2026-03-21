import { useState } from "react";
import { useAppStore } from "@/stores/app-store";
import { PanelLeft, Settings, Download } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { save as saveDialog } from "@tauri-apps/plugin-dialog";
import { writeFile, writeBinaryFile } from "@/lib/tauri";
import { htmlToMarkdown } from "@/lib/markdown";
import { exportHtml, exportPdf, exportDocx } from "@/lib/export";

interface TitlebarActionsProps {
  side: "left" | "right";
}

export function TitlebarActions({ side }: TitlebarActionsProps) {
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);
  const hasOpenTabs = useAppStore((s) => s.tabs.length > 0);
  const documentTitle = useAppStore((s) => s.documentTitle);
  const editor = useAppStore((s) => s.editor);
  const [exportOpen, setExportOpen] = useState(false);

  const handleExport = async (format: "html" | "pdf" | "docx" | "md") => {
    setExportOpen(false);
    if (!editor) return;

    try {
      if (format === "md") {
        const md = htmlToMarkdown(editor.getHTML());
        const path = await saveDialog({
          filters: [{ name: "Markdown", extensions: ["md"] }],
          defaultPath: `${documentTitle}.md`,
        });
        if (path) await writeFile(path, md);
      } else if (format === "html") {
        const html = exportHtml(editor, documentTitle);
        const path = await saveDialog({
          filters: [{ name: "HTML", extensions: ["html"] }],
          defaultPath: `${documentTitle}.html`,
        });
        if (path) await writeFile(path, html);
      } else if (format === "pdf") {
        await exportPdf(editor, documentTitle);
      } else if (format === "docx") {
        const buffer = await exportDocx(editor, documentTitle);
        const path = await saveDialog({
          filters: [{ name: "Word Document", extensions: ["docx"] }],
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
        aria-label="Toggle sidebar"
      >
        <PanelLeft size={16} />
      </button>

      {/* Export menu */}
      {hasOpenTabs && (
        <div className="relative">
          <button
            onClick={() => setExportOpen(!exportOpen)}
            className="p-1.5 rounded-md hover:bg-foreground/10 transition-colors text-foreground-secondary hover:text-foreground"
            aria-label="Export"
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
                    { label: "Markdown (.md)", format: "md" as const },
                    { label: "HTML (.html)", format: "html" as const },
                    { label: "PDF (.pdf)", format: "pdf" as const },
                    { label: "Word (.docx)", format: "docx" as const },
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
        aria-label="Settings"
      >
        <Settings size={16} />
      </button>
    </div>
  );
}
