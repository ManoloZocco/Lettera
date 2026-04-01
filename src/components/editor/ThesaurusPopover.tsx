import type { Editor } from "@tiptap/react";
import { useEffect, useState, useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { fetchSynonyms, type Synonym } from "@/lib/thesaurus";
import { motion } from "framer-motion";
import { Loader2, Languages } from "lucide-react";

interface ThesaurusPopoverProps {
  editor: Editor;
  onClose: () => void;
}

export function ThesaurusPopover({ editor, onClose }: ThesaurusPopoverProps) {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [synonyms, setSynonyms] = useState<Synonym[]>([]);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const [selectedWord, setSelectedWord] = useState("");
  const lang = useAppStore((s) => s.settings.language);
  const popoverRef = useRef<HTMLDivElement>(null);

  const updatePositionAndFetch = useCallback(async () => {
    const { from, to, empty } = editor.state.selection;
    if (empty) {
      onClose();
      return;
    }

    const word = editor.state.doc.textBetween(from, to, " ");
    setSelectedWord(word);

    const start = editor.view.coordsAtPos(from);
    const end = editor.view.coordsAtPos(to);
    const gap = 8;
    
    const topPx = end.bottom + gap;
    const leftPx = (start.left + end.left) / 2;

    setPosition({ top: topPx, left: leftPx });

    setLoading(true);
    const results = await fetchSynonyms(word, lang);
    setSynonyms(results);
    setLoading(false);
  }, [editor, lang, onClose]);

  useEffect(() => {
    updatePositionAndFetch();
  }, [updatePositionAndFetch]);

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [onClose]);

  const handleReplace = (replacement: string) => {
    editor
      .chain()
      .focus()
      .insertContent(replacement)
      .run();
    onClose();
  };

  return (
    <motion.div
      ref={popoverRef}
      initial={{ opacity: 0, y: 4, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 4, scale: 0.95 }}
      transition={{ duration: 0.12 }}
      className="fixed z-[60] min-w-[180px] max-w-[240px] rounded-lg border border-border bg-background p-1.5 shadow-xl"
      style={{
        top: `${position.top}px`,
        left: `${position.left}px`,
        transform: "translateX(-50%)",
      }}
    >
      <div className="px-2 py-1 mb-1 border-b border-border/50 flex items-center justify-between gap-3">
        <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider truncate max-w-[120px]">
          {selectedWord}
        </span>
        <Languages size={10} className="text-muted-foreground/40" />
      </div>

      <div className="max-h-[200px] overflow-y-auto scrollbar-none space-y-0.5">
        {loading ? (
          <div className="flex items-center justify-center py-4 text-muted-foreground">
            <Loader2 size={14} className="animate-spin" />
          </div>
        ) : synonyms.length > 0 ? (
          synonyms.map((syn) => (
            <button
              key={syn.word}
              onClick={() => handleReplace(syn.word)}
              className="w-full text-left px-2 py-1 rounded-md text-xs text-foreground hover:bg-primary/10 hover:text-primary transition-colors flex items-center justify-between group"
            >
              <span className="truncate">{syn.word}</span>
              {syn.score && (
                <span className="text-[8px] opacity-0 group-hover:opacity-30 tabular-nums">
                  {Math.round(syn.score / 100)}
                </span>
              )}
            </button>
          ))
        ) : (
          <div className="py-2 px-2 text-[10px] text-muted-foreground italic text-center">
            {t("editor.noSynonyms", "No synonyms found")}
          </div>
        )}
      </div>
    </motion.div>
  );
}
