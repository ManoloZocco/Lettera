import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { CompileConfig } from "@/lib/binder";
import type { CompileDocument } from "@/lib/compile";

interface CompilePreviewProps {
  documents: CompileDocument[];
  config: CompileConfig;
}

/**
 * Paginated manuscript preview.
 * Each chapter starts on a new "page" when separator is pageBreak.
 * Otherwise chapters flow with visual separators between them.
 */
export function CompilePreview({ documents, config }: CompilePreviewProps) {
  const { t } = useTranslation();

  const selectedDocs = documents.filter((d) => !d.missing);
  const totalWords = selectedDocs.reduce((sum, d) => sum + d.wordCount, 0);

  // Build per-chapter HTML blocks
  const chapterBlocks = useMemo(() => {
    return selectedDocs.map((doc) => {
      let html = "";
      if (config.autoHeading) {
        const tag = `h${config.headingLevel}`;
        html += `<${tag}>${escapeHtml(doc.title)}</${tag}>`;
      }
      html += doc.html;
      return { id: doc.id, title: doc.title, html, wordCount: doc.wordCount };
    });
    // eslint-disable-next-line react-hooks/preserve-manual-memoization -- `selectedDocs` is derived from `documents` each render; manual deps are intentional
  }, [selectedDocs, config.autoHeading, config.headingLevel]);

  const marginCss =
    config.margins === "narrow" ? "28px"
    : config.margins === "wide" ? "52px"
    : "40px";

  const lineHeight =
    config.lineSpacing === "single" ? "1.4"
    : config.lineSpacing === "double" ? "2.0"
    : "1.6";

  if (documents.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground/40 text-xs">
        {t("compile.noDocuments", "Nessun documento selezionato")}
      </div>
    );
  }

  const usePageBreaks = config.separator === "pageBreak";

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
      <div className="flex-1 overflow-y-auto scrollbar-auto-hide p-6">
        <div className="flex flex-col items-center gap-6 pb-6">
          {usePageBreaks ? (
            /* === Page-per-chapter layout === */
            chapterBlocks.map((chapter, i) => (
              <PageSheet
                key={chapter.id}
                html={chapter.html}
                config={config}
                marginCss={marginCss}
                lineHeight={lineHeight}
                pageNumber={config.pageNumbers ? i + 1 : undefined}
                pageNumberPosition={config.pageNumberPosition}
              />
            ))
          ) : (
            /* === Single continuous sheet with separators === */
            <PageSheet
              html={buildContinuousHtml(chapterBlocks, config)}
              config={config}
              marginCss={marginCss}
              lineHeight={lineHeight}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Individual page sheet ──────────────────────────────────── */

function PageSheet({
  html,
  config,
  marginCss,
  lineHeight,
  pageNumber,
  pageNumberPosition,
}: {
  html: string;
  config: CompileConfig;
  marginCss: string;
  lineHeight: string;
  pageNumber?: number;
  pageNumberPosition?: string;
}) {
  return (
    <div
      className="relative bg-white text-[#1a1a1a] shrink-0"
      style={{
        width: "595px",
        minHeight: "842px",
        padding: marginCss,
        fontFamily: `'${config.fontFamily}', Georgia, serif`,
        fontSize: `${config.fontSizePt}pt`,
        lineHeight,
        boxShadow: "0 2px 16px rgba(0,0,0,0.12), 0 1px 3px rgba(0,0,0,0.08)",
        borderRadius: "2px",
      }}
    >
      <div
        className="compile-preview-content"
        dangerouslySetInnerHTML={{ __html: html }}
      />

      {/* Page number */}
      {pageNumber != null && (
        <div
          className="absolute bottom-3 text-[9pt] text-[#999]"
          style={{
            left: pageNumberPosition === "bottomRight" ? "auto" : "50%",
            right: pageNumberPosition === "bottomRight" ? marginCss : "auto",
            transform: pageNumberPosition === "bottomRight" ? "none" : "translateX(-50%)",
          }}
        >
          {pageNumber}
        </div>
      )}
    </div>
  );
}

/* ── Helpers ────────────────────────────────────────────────── */

function buildContinuousHtml(
  chapters: { html: string }[],
  config: CompileConfig,
): string {
  const parts: string[] = [];

  for (let i = 0; i < chapters.length; i++) {
    if (i > 0) {
      switch (config.separator) {
        case "horizontalRule":
          parts.push('<hr style="border: none; border-top: 1px solid #ddd; margin: 2em 0;" />');
          break;
        case "extraSpace":
          parts.push('<div style="height: 3em;"></div>');
          break;
      }
    }
    parts.push(chapters[i]!.html);
  }

  return parts.join("\n");
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
