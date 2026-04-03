import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import type { Editor } from "@tiptap/react";
import { List, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface HeadingItem {
  id: string;
  level: number;
  text: string;
  pos: number;
  wordCount: number;
}

/** Single-pass extraction: collects headings and counts section words in one traversal */
function extractHeadings(editor: Editor): HeadingItem[] {
  const headings: HeadingItem[] = [];
  const doc = editor.state.doc;

  // First pass: collect heading positions
  doc.descendants((node, pos) => {
    if (node.type.name === "heading") {
      headings.push({
        id: `heading-${pos}`,
        level: node.attrs.level as number,
        text: node.textContent || "Untitled",
        pos,
        wordCount: 0,
      });
    }
  });

  if (headings.length === 0) return headings;

  // Single pass for word counts: walk text nodes once, attribute to current section
  let currentIdx = 0;
  let sectionWords = 0;

  doc.descendants((node, pos) => {
    // Move to next section when we pass its heading position
    while (
      currentIdx + 1 < headings.length &&
      pos >= headings[currentIdx + 1]!.pos
    ) {
      headings[currentIdx]!.wordCount = sectionWords;
      sectionWords = 0;
      currentIdx++;
    }

    if (node.isText && node.text) {
      sectionWords += node.text.trim().split(/\s+/).filter(Boolean).length;
    }
  });

  // Assign last section
  headings[currentIdx]!.wordCount = sectionWords;

  return headings;
}

interface DocumentOutlineProps {
  editor: Editor;
}

export function DocumentOutline({ editor }: DocumentOutlineProps) {
  const { t } = useTranslation();

  // Subscribe to editor updates so the outline re-renders on every document change.
  // useMemo(deps=[editor.state.doc]) alone is NOT enough — React only evaluates deps
  // when the component re-renders, and DocumentOutline's parent (Sidebar) never
  // re-renders on editor changes because the `editor` store reference is stable.
  const [headings, setHeadings] = useState(() => extractHeadings(editor));

  useEffect(() => {
    // Initial extraction when editor prop changes (e.g. tab switch)
    setHeadings(extractHeadings(editor));

    const handleUpdate = () => setHeadings(extractHeadings(editor));
    editor.on("update", handleUpdate);
    return () => {
      editor.off("update", handleUpdate);
    };
  }, [editor]);

  const scrollToHeading = (pos: number) => {
    editor.chain().focus().setTextSelection(pos + 1).run();

    // Scroll the heading into view
    const { view } = editor;
    const coords = view.coordsAtPos(pos + 1);
    const editorEl = view.dom.closest(".overflow-y-auto");
    if (editorEl) {
      const rect = editorEl.getBoundingClientRect();
      const scrollTop = coords.top - rect.top - 80;
      editorEl.scrollBy({ top: scrollTop, behavior: "smooth" });
    }
  };

  if (headings.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-muted-foreground/50">
        <List size={20} strokeWidth={1.5} className="mb-2 opacity-50" />
        <p className="text-xs text-center px-4">
          {t("sidebar.outlineEmpty")}
        </p>
      </div>
    );
  }

  return (
    <div className="py-1">
      {headings.map((heading) => (
        <button
          key={heading.id}
          onClick={() => scrollToHeading(heading.pos)}
          className={cn(
            "w-full flex items-center gap-1.5 px-2 py-1 rounded-md text-left text-xs transition-colors",
            "text-muted-foreground hover:bg-foreground/5 hover:text-foreground group"
          )}
          style={{ paddingLeft: `${(heading.level - 1) * 12 + 8}px` }}
        >
          <ChevronRight size={10} className="shrink-0 opacity-40" />
          <span className="flex-1 truncate">{heading.text}</span>
          <span className="text-[10px] text-muted-foreground/30 group-hover:text-muted-foreground/50 tabular-nums">
            {heading.wordCount}w
          </span>
        </button>
      ))}
    </div>
  );
}
