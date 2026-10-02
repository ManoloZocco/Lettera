import { useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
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
  const [defaultFormat, setDefaultFormat] = useState<ExportFormat>("pdf");

  const defaultLabel = FORMATS.find((f) => f.value === defaultFormat)?.label ?? "PDF";

  return (
    <div className="relative">
      <div className="flex items-stretch rounded-lg overflow-hidden">
        {/* Main button */}
        <button
          type="button"
          disabled={disabled}
          onClick={() => onExport(defaultFormat)}
          className={cn(
            "flex items-center gap-2 px-4 py-2 text-xs font-medium transition-colors",
            disabled
              ? "bg-muted text-muted-foreground cursor-not-allowed"
              : "bg-primary text-primary-foreground hover:bg-primary/90",
          )}
        >
          <Download aria-hidden="true" size={14} />
          {t("compile.export", "Esporta")} {defaultLabel}
        </button>

        {/* Format menu: arrows, Escape and focus return come from Radix */}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              disabled={disabled}
              aria-label={t("compile.chooseFormat", "Scegli il formato di esportazione")}
              className={cn(
                "flex items-center px-2 border-l transition-colors",
                disabled
                  ? "bg-muted text-muted-foreground cursor-not-allowed border-muted-foreground/10"
                  : "bg-primary text-primary-foreground hover:bg-primary/90 border-primary-foreground/20",
              )}
            >
              <ChevronDown aria-hidden="true" size={12} />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              side="top"
              sideOffset={4}
              className="z-(--z-popover) w-40 overflow-hidden rounded-lg border border-border bg-background shadow-lg"
            >
              {FORMATS.map((fmt) => (
                <DropdownMenu.Item
                  key={fmt.value}
                  onSelect={() => {
                    setDefaultFormat(fmt.value);
                    onExport(fmt.value);
                  }}
                  className={cn(
                    "w-full cursor-pointer px-3 py-2 text-left text-caption outline-hidden transition-colors data-[highlighted]:bg-foreground/10",
                    fmt.value === defaultFormat ? "font-medium text-primary" : "text-foreground",
                  )}
                >
                  {fmt.label}
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </div>
  );
}
