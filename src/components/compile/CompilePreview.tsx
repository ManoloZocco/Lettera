import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { CompileConfig } from "@/lib/binder";
import type { CompileDocument } from "@/lib/compile";
import { buildCompiledHtml } from "@/lib/compile";

interface CompilePreviewProps {
  documents: CompileDocument[];
  config: CompileConfig;
}

export function CompilePreview({ documents, config }: CompilePreviewProps) {
  const { t } = useTranslation();

  const selectedDocs = documents.filter((d) => !d.missing);

  const totalWords = selectedDocs.reduce((sum, d) => sum + d.wordCount, 0);

  const compiledHtml = useMemo(
    () => buildCompiledHtml(selectedDocs, config),
    [selectedDocs, config],
  );

  const marginCss = config.margins === "narrow" ? "28px"
    : config.margins === "wide" ? "52px"
    : "40px";

  const lineHeight = config.lineSpacing === "single" ? "1.4"
    : config.lineSpacing === "double" ? "2.0"
    : "1.6";

  if (documents.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground/40 text-xs">
        {t("compile.noDocuments", "Nessun documento selezionato")}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full" style={{ backgroundColor: "rgba(0,0,0,0.06)" }}>
      {/* Stats bar */}
      <div
        className="flex items-center justify-between px-4 py-1.5 shrink-0 text-[10px] text-muted-foreground/60"
        style={{ borderBottom: "1px solid var(--border)" }}
      >
        <span>
          {selectedDocs.length} {t("compile.chapters", "capitoli")}
        </span>
        <span>
          {totalWords.toLocaleString()} {t("compile.words", "parole")}
        </span>
      </div>

      {/* Scrollable preview area */}
      <div className="flex-1 overflow-y-auto scrollbar-auto-hide p-6 flex justify-center">
        <div
          className="bg-white text-[#1a1a1a] rounded-sm"
          style={{
            width: "595px",
            minHeight: "842px",
            padding: marginCss,
            fontFamily: `'${config.fontFamily}', Georgia, serif`,
            fontSize: `${config.fontSizePt}pt`,
            lineHeight,
            boxShadow: "0 4px 24px rgba(0,0,0,0.15), 0 1px 4px rgba(0,0,0,0.1)",
          }}
        >
          <div
            className="compile-preview-content"
            style={{
              /* Basic prose styles for the preview */
            }}
            dangerouslySetInnerHTML={{ __html: compiledHtml }}
          />
        </div>
      </div>
    </div>
  );
}
