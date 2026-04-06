import { useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { GripVertical, FileText, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CompileDocument } from "@/lib/compile";

interface CompileDocumentListProps {
  documents: CompileDocument[];
  selectedIds: Set<string>;
  onToggle: (id: string) => void;
  onToggleAll: () => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
}

export function CompileDocumentList({
  documents,
  selectedIds,
  onToggle,
  onToggleAll,
  onReorder,
}: CompileDocumentListProps) {
  const { t } = useTranslation();
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const latestOverIndex = useRef<number | null>(null);

  const allSelected = documents.length > 0 && documents.every((d) => selectedIds.has(d.id));
  const totalWords = documents
    .filter((d) => selectedIds.has(d.id) && !d.missing)
    .reduce((sum, d) => sum + d.wordCount, 0);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent, index: number) => {
      e.preventDefault();
      setDragIndex(index);
      latestOverIndex.current = index;
      setOverIndex(index);

      const onPointerMove = (ev: PointerEvent) => {
        const items = document.querySelectorAll("[data-compile-doc-index]");
        let closest = index;
        let minDist = Infinity;
        items.forEach((el) => {
          const rect = el.getBoundingClientRect();
          const center = rect.top + rect.height / 2;
          const dist = Math.abs(ev.clientY - center);
          if (dist < minDist) {
            minDist = dist;
            closest = Number(el.getAttribute("data-compile-doc-index"));
          }
        });
        latestOverIndex.current = closest;
        setOverIndex(closest);
      };

      const onPointerUp = () => {
        const finalOver = latestOverIndex.current;
        if (finalOver !== null && finalOver !== index) {
          onReorder(index, finalOver);
        }
        setDragIndex(null);
        setOverIndex(null);
        latestOverIndex.current = null;
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
      };

      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);
    },
    [onReorder],
  );

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-3 py-2 border-b shrink-0" style={{ borderColor: "var(--border)" }}>
        <div className="flex items-center justify-between mb-1">
          <h3 className="text-xs font-medium text-foreground uppercase tracking-wider">
            {t("compile.documents", "Documenti")}
          </h3>
          <button
            onClick={onToggleAll}
            className="text-[10px] text-primary hover:text-primary/80 transition-colors"
          >
            {allSelected
              ? t("compile.deselectAll", "Deseleziona tutto")
              : t("compile.selectAll", "Seleziona tutto")}
          </button>
        </div>
        <p className="text-[10px] text-muted-foreground/60">
          {selectedIds.size} / {documents.length} — {totalWords.toLocaleString()} {t("compile.words", "parole")}
        </p>
      </div>

      {/* Document list */}
      <div className="flex-1 overflow-y-auto scrollbar-auto-hide py-1">
        {documents.map((doc, index) => (
          <div
            key={doc.id}
            data-compile-doc-index={index}
            className={cn(
              "flex items-center gap-2 px-2 py-1.5 mx-1 rounded-md transition-colors",
              dragIndex === index && "opacity-50",
              overIndex === index && dragIndex !== null && dragIndex !== index && "bg-primary/10",
              selectedIds.has(doc.id)
                ? "text-foreground"
                : "text-muted-foreground/50",
            )}
          >
            {/* Drag handle */}
            <button
              className="shrink-0 cursor-grab active:cursor-grabbing text-muted-foreground/30 hover:text-muted-foreground/60 transition-colors"
              onPointerDown={(e) => handlePointerDown(e, index)}
            >
              <GripVertical size={12} />
            </button>

            {/* Checkbox */}
            <input
              type="checkbox"
              checked={selectedIds.has(doc.id)}
              onChange={() => onToggle(doc.id)}
              className="shrink-0 accent-primary"
            />

            {/* Icon + title */}
            {doc.missing ? (
              <AlertTriangle size={12} className="shrink-0 text-destructive" />
            ) : (
              <FileText size={12} className="shrink-0 opacity-40" />
            )}

            <span
              className={cn(
                "flex-1 text-[11px] truncate",
                doc.missing && "line-through text-destructive/60",
              )}
              title={doc.path}
            >
              {doc.title}
            </span>

            {/* Word count */}
            {!doc.missing && (
              <span className="text-[9px] text-muted-foreground/40 tabular-nums shrink-0">
                {doc.wordCount.toLocaleString()}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
