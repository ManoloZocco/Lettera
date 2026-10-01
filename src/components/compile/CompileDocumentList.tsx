import { useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { GripVertical, FileText, AlertTriangle, ChevronUp, ChevronDown } from "lucide-react";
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
  const [announcement, setAnnouncement] = useState("");

  // The same move the drag makes, as plain buttons: dragging is not an option
  // for everyone (WCAG 2.5.7), and a keyboard has nothing to drag with.
  const moveBy = useCallback(
    (index: number, delta: -1 | 1) => {
      const target = index + delta;
      const doc = documents[index];
      if (!doc || target < 0 || target >= documents.length) return;
      onReorder(index, target);
      setAnnouncement(
        t("compile.movedTo", "{{title}}: posizione {{position}} di {{total}}", {
          title: doc.title,
          position: target + 1,
          total: documents.length,
        }),
      );
    },
    [documents, onReorder, t],
  );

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
            type="button"
            onClick={onToggleAll}
            className="inline-flex h-6 items-center text-[11px] text-primary hover:text-primary/80 transition-colors"
          >
            {allSelected
              ? t("compile.deselectAll", "Deseleziona tutto")
              : t("compile.selectAll", "Seleziona tutto")}
          </button>
        </div>
        <p className="text-[11px] text-muted-foreground">
          {selectedIds.size} / {documents.length} — {totalWords.toLocaleString()} {t("compile.words", "parole")}
        </p>
      </div>

      <span role="status" className="sr-only">
        {announcement}
      </span>

      {/* Document list */}
      <div
        role="list"
        aria-label={t("compile.documents", "Documenti")}
        className="flex-1 overflow-y-auto scrollbar-auto-hide py-1"
      >
        {documents.map((doc, index) => (
          <div
            key={doc.id}
            role="listitem"
            data-compile-doc-index={index}
            className={cn(
              "group relative flex items-center gap-2 px-2 py-1.5 mx-1 rounded-md transition-colors",
              dragIndex === index && "opacity-50",
              overIndex === index && dragIndex !== null && dragIndex !== index && "bg-primary/10",
              selectedIds.has(doc.id)
                ? "text-foreground"
                : "text-muted-foreground",
            )}
          >
            {/* Drag handle */}
            <span
              aria-hidden="true"
              className="shrink-0 cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground transition-colors"
              onPointerDown={(e) => handlePointerDown(e, index)}
            >
              <GripVertical size={12} />
            </span>

            {/* Checkbox */}
            <input
              type="checkbox"
              checked={selectedIds.has(doc.id)}
              aria-label={doc.title}
              onChange={() => onToggle(doc.id)}
              className="shrink-0 accent-primary"
            />

            {/* Icon + title */}
            {doc.missing ? (
              <AlertTriangle aria-hidden="true" size={12} className="shrink-0 text-destructive" />
            ) : (
              <FileText aria-hidden="true" size={12} className="shrink-0 opacity-40" />
            )}

            <span
              className={cn(
                "flex-1 text-[11px] truncate",
                doc.missing && "line-through text-destructive",
              )}
              title={doc.path}
            >
              {doc.title}
              {doc.missing && (
                <span className="sr-only"> ({t("compile.missing", "file mancante")})</span>
              )}
            </span>

            {/* Word count */}
            {!doc.missing && (
              <span className="text-[11px] text-muted-foreground tabular-nums shrink-0">
                {doc.wordCount.toLocaleString()}
              </span>
            )}

            {/* Move up / down: shown on hover and whenever focus is inside the row */}
            <div className="absolute right-1 top-1/2 flex -translate-y-1/2 gap-0.5 rounded-md bg-background opacity-0 shadow-sm group-hover:opacity-100 group-focus-within:opacity-100">
              <button
                type="button"
                onClick={() => moveBy(index, -1)}
                disabled={index === 0}
                aria-label={`${t("compile.moveUp", "Sposta su")}: ${doc.title}`}
                className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/10 hover:text-foreground disabled:opacity-40"
              >
                <ChevronUp aria-hidden="true" size={12} />
              </button>
              <button
                type="button"
                onClick={() => moveBy(index, 1)}
                disabled={index === documents.length - 1}
                aria-label={`${t("compile.moveDown", "Sposta giù")}: ${doc.title}`}
                className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/10 hover:text-foreground disabled:opacity-40"
              >
                <ChevronDown aria-hidden="true" size={12} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
