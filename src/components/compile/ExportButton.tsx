import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Download, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type ExportFormat = "pdf" | "docx" | "odt" | "html" | "markdown";

interface ExportButtonProps {
  disabled: boolean;
  onExport: (format: ExportFormat) => void;
}

const FORMATS: { value: ExportFormat; label: string }[] = [
  { value: "pdf", label: "PDF" },
  { value: "docx", label: "DOCX" },
  { value: "odt", label: "ODT" },
  { value: "html", label: "HTML" },
  { value: "markdown", label: "Markdown" },
];

export function ExportButton({ disabled, onExport }: ExportButtonProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [defaultFormat, setDefaultFormat] = useState<ExportFormat>("pdf");
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("mousedown", onClick);
    return () => window.removeEventListener("mousedown", onClick);
  }, [open]);

  const defaultLabel = FORMATS.find((f) => f.value === defaultFormat)?.label ?? "PDF";

  return (
    <div className="relative" ref={dropdownRef}>
      <div className="flex items-stretch rounded-lg overflow-hidden">
        {/* Main button */}
        <button
          disabled={disabled}
          onClick={() => onExport(defaultFormat)}
          className={cn(
            "flex items-center gap-2 px-4 py-2 text-xs font-medium transition-colors",
            disabled
              ? "bg-muted text-muted-foreground/40 cursor-not-allowed"
              : "bg-primary text-primary-foreground hover:bg-primary/90",
          )}
        >
          <Download size={14} />
          {t("compile.export", "Esporta")} {defaultLabel}
        </button>

        {/* Dropdown toggle */}
        <button
          disabled={disabled}
          onClick={() => setOpen(!open)}
          className={cn(
            "flex items-center px-2 border-l transition-colors",
            disabled
              ? "bg-muted text-muted-foreground/40 cursor-not-allowed border-muted-foreground/10"
              : "bg-primary text-primary-foreground hover:bg-primary/90 border-primary-foreground/20",
          )}
        >
          <ChevronDown size={12} />
        </button>
      </div>

      {/* Dropdown */}
      {open && (
        <div
          className="absolute bottom-full right-0 mb-1 w-40 rounded-lg shadow-lg overflow-hidden z-10"
          style={{
            backgroundColor: "var(--background)",
            border: "1px solid var(--border)",
          }}
        >
          {FORMATS.map((fmt) => (
            <button
              key={fmt.value}
              onClick={() => {
                setDefaultFormat(fmt.value);
                setOpen(false);
                onExport(fmt.value);
              }}
              className={cn(
                "w-full px-3 py-2 text-left text-[11px] transition-colors",
                fmt.value === defaultFormat
                  ? "bg-primary/10 text-primary"
                  : "text-foreground hover:bg-foreground/5",
              )}
            >
              {fmt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
