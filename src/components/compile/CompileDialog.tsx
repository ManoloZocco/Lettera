import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion } from "framer-motion";
import { X, GripHorizontal } from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { DEFAULT_COMPILE_CONFIG } from "@/lib/binder";
import type { CompileConfig } from "@/lib/binder";
import {
  flattenBinderTree,
  loadCompileDocuments,
  buildCompiledHtml,
  buildCompiledHtmlPage,
  buildCompiledMarkdown,
} from "@/lib/compile";
import type { CompileDocument } from "@/lib/compile";
import { CompileDocumentList } from "./CompileDocumentList";
import { CompilePreview } from "./CompilePreview";
import { CompileSettings } from "./CompileSettings";
import { ExportButton } from "./ExportButton";
import type { ExportFormat } from "./ExportButton";

export function CompileDialog() {
  const { t } = useTranslation();
  const open = useAppStore((s) => s.compileDialogOpen);
  const setOpen = useAppStore((s) => s.setCompileDialogOpen);
  const activeProjectDir = useAppStore((s) => s.activeProjectDir);
  const projectManifest = useAppStore((s) => s.projectManifest);
  const constraintsRef = useRef(null);

  // Local state
  const [allDocs, setAllDocs] = useState<CompileDocument[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [docOrder, setDocOrder] = useState<string[]>([]);
  const [config, setConfig] = useState<CompileConfig>(DEFAULT_COMPILE_CONFIG);
  const [loading, setLoading] = useState(false);
  const [pdfPath, setPdfPath] = useState<string>("");
  const [compiling, setCompiling] = useState<boolean>(false);

  // Load documents when dialog opens
  useEffect(() => {
    if (!open || !activeProjectDir || !projectManifest) return;

    // Initialize config from manifest or defaults
    setConfig(projectManifest.compileConfig ?? DEFAULT_COMPILE_CONFIG);

    setLoading(true);

    // Pick up text files created after the project was set up. When new
    // files are found the store manifest is refreshed, which re-runs this
    // effect once with the updated tree (and then stabilizes).
    import("@/lib/binder").then(({ syncManifestWithFolder }) =>
      syncManifestWithFolder(activeProjectDir, projectManifest).then(({ manifest, changed }) => {
        if (changed) void useAppStore.getState().openProject(activeProjectDir, manifest);
      }),
    ).catch(() => {});

    const items = flattenBinderTree(projectManifest.tree);

    loadCompileDocuments(activeProjectDir, items).then((docs) => {
      setAllDocs(docs);

      // Initialize selection: from saved config or all
      const savedIds = projectManifest.compileConfig?.selectedDocIds;
      if (savedIds && savedIds.length > 0) {
        setSelectedIds(new Set(savedIds));
      } else {
        setSelectedIds(new Set(docs.map((d) => d.id)));
      }

      // Initialize order: from saved config or default
      const savedOrder = projectManifest.compileConfig?.docOrder;
      if (savedOrder && savedOrder.length > 0) {
        setDocOrder(savedOrder);
      } else {
        setDocOrder(docs.map((d) => d.id));
      }

      setLoading(false);
    });
  }, [open, activeProjectDir, projectManifest]);

  // Ordered and filtered documents for display
  const orderedDocs = useMemo(() => {
    if (docOrder.length === 0) return allDocs;
    const map = new Map(allDocs.map((d) => [d.id, d]));
    const ordered: CompileDocument[] = [];
    for (const id of docOrder) {
      const doc = map.get(id);
      if (doc) ordered.push(doc);
    }
    // Add any docs not in the order (new files)
    for (const doc of allDocs) {
      if (!docOrder.includes(doc.id)) ordered.push(doc);
    }
    return ordered;
  }, [allDocs, docOrder]);

  // Filtered docs for preview (only selected, non-missing)
  const previewDocs = useMemo(
    () => orderedDocs.filter((d) => selectedIds.has(d.id)),
    [orderedDocs, selectedIds],
  );

  // Trigger PDF compile on config / previewDocs change with 750ms debounce
  useEffect(() => {
    if (!open || previewDocs.length === 0) {
      setPdfPath("");
      return;
    }

    setCompiling(true);

    const timer = setTimeout(async () => {
      try {
        const { compileProjectToPdf } = await import("@/lib/tauri");
        const path = await compileProjectToPdf(previewDocs, config);
        setPdfPath(path);
      } catch (err) {
        console.error("PDF preview compilation failed:", err);
      } finally {
        setCompiling(false);
      }
    }, 750);

    return () => clearTimeout(timer);
  }, [open, previewDocs, config]);

  // Close dialog + save config
  const handleClose = useCallback(async () => {
    // Save compile config to manifest
    if (activeProjectDir && projectManifest) {
      const updatedConfig: CompileConfig = {
        ...config,
        selectedDocIds: Array.from(selectedIds),
        docOrder,
      };
      try {
        const { saveProjectManifest } = await import("@/lib/binder");
        await saveProjectManifest(activeProjectDir, {
          ...projectManifest,
          compileConfig: updatedConfig,
        });
      } catch (err) {
        console.error("Failed to save compile config:", err);
      }
    }
    setOpen(false);
  }, [activeProjectDir, projectManifest, config, selectedIds, docOrder, setOpen]);

  // Escape key
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, handleClose]);

  // Toggle single doc
  const handleToggle = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  // Toggle all
  const handleToggleAll = useCallback(() => {
    setSelectedIds((prev) => {
      const allSelected = allDocs.length > 0 && allDocs.every((d) => prev.has(d.id));
      if (allSelected) {
        return new Set();
      }
      return new Set(allDocs.map((d) => d.id));
    });
  }, [allDocs]);

  // Reorder
  const handleReorder = useCallback((fromIndex: number, toIndex: number) => {
    setDocOrder((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      if (!moved) return prev;
      next.splice(toIndex, 0, moved);
      return next;
    });

    setAllDocs((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      if (!moved) return prev;
      next.splice(toIndex, 0, moved);
      return next;
    });
  }, []);

  // Export handler
  const handleExport = useCallback(
    async (format: ExportFormat) => {
      if (previewDocs.length === 0) return;

      const title = projectManifest?.title ?? "Manuscript";

      try {
        const { save } = await import("@tauri-apps/plugin-dialog");
        const { writeFile, writeBinaryFile } = await import("@/lib/tauri");

        switch (format) {
          case "pdf": {
            // Build HTML page and use print-to-PDF
            const html = buildCompiledHtmlPage(
              buildCompiledHtml(previewDocs, config),
              title,
              config,
            );
            // Create a hidden iframe for printing
            const iframe = document.createElement("iframe");
            iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:none;";
            document.body.appendChild(iframe);
            const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
            if (iframeDoc) {
              iframeDoc.open();
              iframeDoc.write(html);
              iframeDoc.close();
              await new Promise<void>((resolve) => {
                const doPrint = () => {
                  iframe.contentWindow?.print();
                  setTimeout(() => {
                    document.body.removeChild(iframe);
                    resolve();
                  }, 1000);
                };
                iframe.onload = doPrint;
                setTimeout(doPrint, 500);
              });
            }
            break;
          }

          case "docx":
          case "odt": {
            const { exportCompiledDocument } = await import("@/lib/compile-export");
            const { settings } = useAppStore.getState();
            const buffer = await exportCompiledDocument(format, previewDocs, config, title, {
              projectDir: activeProjectDir,
              style: settings.exportDocxStyle,
              language: settings.spellcheckLanguage,
            });
            const path = await save({
              filters:
                format === "odt"
                  ? [{ name: "OpenDocument Text", extensions: ["odt"] }]
                  : [{ name: "Word Document", extensions: ["docx"] }],
              defaultPath: `${title}.${format}`,
            });
            if (path) await writeBinaryFile(path, buffer);
            break;
          }

          case "html": {
            const html = buildCompiledHtmlPage(
              buildCompiledHtml(previewDocs, config),
              title,
              config,
            );
            const path = await save({
              filters: [{ name: "HTML", extensions: ["html"] }],
              defaultPath: `${title}.html`,
            });
            if (path) await writeFile(path, html);
            break;
          }

          case "markdown": {
            const md = buildCompiledMarkdown(previewDocs, config);
            const path = await save({
              filters: [{ name: "Markdown", extensions: ["md"] }],
              defaultPath: `${title}.md`,
            });
            if (path) await writeFile(path, md);
            break;
          }
        }
      } catch (err) {
        console.error("Export failed:", err);
        const { toast } = await import("sonner");
        toast.error(t("export.failed"), { description: err instanceof Error ? err.message : String(err) });
      }
    },
    [previewDocs, config, projectManifest, activeProjectDir, t],
  );

  return (
    <AnimatePresence>
      {open && (
        <div
          ref={constraintsRef}
          className="fixed inset-0 z-[110] flex items-center justify-center"
          style={{ backgroundColor: "rgba(0,0,0,0.4)", backdropFilter: "blur(4px)" }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="relative w-[95vw] max-w-[1200px] h-[85vh] max-h-[min(800px,90vh)] bg-background/95 backdrop-blur-xl rounded-xl overflow-hidden flex flex-col"
            style={{
              boxShadow: "var(--shadow-deep, 0 25px 50px rgba(0,0,0,0.3))",
              border: "1px solid var(--border)",
            }}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between px-4 py-2 shrink-0"
              style={{
                borderBottom: "1px solid var(--border)",
                backgroundColor: "rgba(0,0,0,0.02)",
              }}
            >
              <div className="flex items-center gap-3 flex-1">
                <GripHorizontal
                  size={14}
                  className="text-muted-foreground/50"
                />
                <h2 className="text-xs font-medium text-foreground uppercase tracking-wider select-none">
                  {t("compile.title", "Compila Progetto")}
                  {projectManifest?.title ? ` — ${projectManifest.title}` : ""}
                </h2>
              </div>
              <button
                onClick={handleClose}
                className="p-1 rounded-md hover:bg-foreground/5 transition-colors text-muted-foreground hover:text-foreground"
                aria-label={t("settings.close", "Close")}
              >
                <X size={16} />
              </button>
            </div>

            {/* Body: three columns */}
            {loading ? (
              <div className="flex-1 flex items-center justify-center text-muted-foreground/40 text-xs">
                {t("common.loading", "Loading...")}
              </div>
            ) : (
              <div className="flex flex-1 min-h-0">
                {/* Left: Document list */}
                <div
                  className="w-[280px] shrink-0"
                  style={{ borderRight: "1px solid var(--border)" }}
                >
                  <CompileDocumentList
                    documents={orderedDocs}
                    selectedIds={selectedIds}
                    onToggle={handleToggle}
                    onToggleAll={handleToggleAll}
                    onReorder={handleReorder}
                  />
                </div>

                {/* Center: Preview */}
                <div className="flex-1 min-w-0">
                  <CompilePreview
                    documents={previewDocs}
                    config={config}
                    pdfPath={pdfPath}
                    compiling={compiling}
                  />
                </div>

                {/* Right: Settings */}
                <div
                  className="w-[280px] shrink-0"
                  style={{ borderLeft: "1px solid var(--border)" }}
                >
                  <CompileSettings config={config} onChange={setConfig} />
                </div>
              </div>
            )}

            {/* Footer: Export button */}
            <div
              className="flex items-center justify-end px-4 py-2 shrink-0"
              style={{
                borderTop: "1px solid var(--border)",
                backgroundColor: "rgba(0,0,0,0.02)",
              }}
            >
              <ExportButton
                disabled={previewDocs.length === 0}
                onExport={handleExport}
              />
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
