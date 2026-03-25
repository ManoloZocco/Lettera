import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { motion, AnimatePresence } from "framer-motion";
import { Download, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ExportOptions, ExportFormat, ExportResolution } from "./types";
import { Slider } from "@/components/ui/Slider";

interface CardExportPopoverProps {
  options: ExportOptions;
  onChange: (options: ExportOptions) => void;
  onExport: () => void;
  isExporting: boolean;
}

export function CardExportPopover({ options, onChange, onExport, isExporting }: CardExportPopoverProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  return (
    <div ref={ref} className="relative z-50">
      <button
        onClick={() => setOpen(!open)}
        disabled={isExporting}
        className={cn(
          "flex items-center gap-1.5 px-3 py-1.5 text-xs text-accent-foreground rounded-md border cursor-pointer transition-colors font-medium",
          open || isExporting
            ? "bg-accent/80 border-accent/80 opacity-80"
            : "bg-accent border-accent hover:bg-accent/90"
        )}
      >
        <Download size={14} />
        {isExporting ? t("cardMode.exporting", "Exporting...") : t("cardMode.exportButton", "Export")}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full right-0 mt-2 w-64 bg-popover border border-border rounded-lg shadow-xl overflow-hidden p-3 space-y-4"
          >
            {/* Format */}
            <div className="space-y-1.5">
              <span className="text-xs text-muted-foreground">{t("cardSettings.exportFormat", "Format")}</span>
              <div className="flex bg-foreground/5 rounded p-0.5">
                {(["png", "jpeg"] as ExportFormat[]).map((fmt) => (
                  <button
                    key={fmt}
                    onClick={() => onChange({ ...options, format: fmt })}
                    className={cn(
                      "flex-1 px-2.5 py-1 text-xs rounded transition-colors uppercase",
                      options.format === fmt
                        ? "bg-accent text-accent-foreground font-medium shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>

            {/* JPEG Quality */}
            {options.format === "jpeg" && (
              <div className="space-y-1.5">
                <span className="text-xs text-muted-foreground">{t("cardSettings.quality", "Quality")}</span>
                <div className="flex items-center gap-3">
                  <Slider
                    min={0.1}
                    max={1}
                    step={0.1}
                    value={options.jpegQuality}
                    onChange={(value) => onChange({ ...options, jpegQuality: value })}
                    className="flex-1"
                  />
                  <span className="text-xs text-muted-foreground tabular-nums w-8 text-right">
                    {Math.round(options.jpegQuality * 100)}%
                  </span>
                </div>
              </div>
            )}

            {/* Resolution */}
            <div className="space-y-1.5">
              <span className="text-xs text-muted-foreground">{t("cardSettings.resolution", "Resolution")}</span>
              <div className="flex bg-foreground/5 rounded p-0.5">
                {(["1x", "2x"] as ExportResolution[]).map((res) => (
                  <button
                    key={res}
                    onClick={() => onChange({ ...options, resolution: res })}
                    className={cn(
                      "flex-1 px-2.5 py-1 text-xs rounded transition-colors",
                      options.resolution === res
                        ? "bg-accent text-accent-foreground font-medium shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {res}
                  </button>
                ))}
              </div>
            </div>

            {/* Scope */}
            <div className="space-y-1.5">
              <span className="text-xs text-muted-foreground">{t("cardSettings.scope", "Scope")}</span>
              <div className="flex bg-foreground/5 rounded p-0.5">
                {[
                  { value: "current" as const, label: t("cardSettings.current", "Current") },
                  { value: "all" as const, label: t("cardSettings.all", "All") },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => onChange({ ...options, scope: opt.value })}
                    className={cn(
                      "flex-1 px-2.5 py-1 text-xs rounded transition-colors",
                      options.scope === opt.value
                        ? "bg-accent text-accent-foreground font-medium shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* ZIP option */}
            {options.scope === "all" && (
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-muted-foreground">{t("cardSettings.zip", "ZIP archive")}</span>
                <button
                  onClick={() => onChange({ ...options, zip: !options.zip })}
                  className={cn(
                    "w-4 h-4 rounded border transition-colors flex items-center justify-center",
                    options.zip
                      ? "bg-accent border-accent"
                      : "border-border bg-foreground/5 hover:border-foreground/40"
                  )}
                >
                  {options.zip && <Check size={10} className="text-accent-foreground" />}
                </button>
              </div>
            )}

            <div className="pt-2">
              <button
                onClick={() => {
                  setOpen(false);
                  onExport();
                }}
                className="w-full flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg bg-accent text-accent-foreground hover:bg-accent/90 transition-colors"
                style={{ boxShadow: "0 2px 10px rgba(0,0,0,0.1)" }}
              >
                <Download size={14} />
                {t("cardMode.exportConfirm", "Export Now")}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
