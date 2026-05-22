import { useTranslation } from "react-i18next";
import type { CompileConfig } from "@/lib/binder";
import type { CompileDocument } from "@/lib/compile";

interface CompilePreviewProps {
  documents: CompileDocument[];
  config: CompileConfig;
  pdfPath: string;
  compiling: boolean;
}

export function CompilePreview({ documents, config: _config, pdfPath, compiling }: CompilePreviewProps) {
  const { t } = useTranslation();

  const selectedDocs = documents.filter((d) => !d.missing);
  const totalWords = selectedDocs.reduce((sum, d) => sum + d.wordCount, 0);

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

      {/* PDF View Container */}
      <div className="relative flex-1 min-h-0 bg-white">
        {pdfPath ? (
          <iframe
            src={`localfile://${pdfPath}`}
            role="document"
            className="w-full h-full border-none"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground/40 text-xs">
            {t("compile.noPreview", "Nessuna anteprima disponibile")}
          </div>
        )}

        {compiling && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/70 backdrop-blur-sm transition-all duration-300">
            <div className="flex flex-col items-center gap-3">
              <div 
                className="w-8 h-8 rounded-full border-2 border-amber-500/20 border-t-amber-600 animate-spin" 
                style={{ borderTopColor: "var(--primary, #d97706)" }}
              />
              <p className="text-xs text-muted-foreground animate-pulse">
                {t("compile.compiling", "Impaginazione del volume in corso...")}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
