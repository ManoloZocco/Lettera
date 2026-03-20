import { useMemo } from "react";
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

function extractHeadings(editor: Editor): HeadingItem[] {
  const headings: HeadingItem[] = [];
  const doc = editor.state.doc;

  doc.descendants((node, pos) => {
    if (node.type.name === "heading") {
      const text = node.textContent;
      const id = `heading-${pos}`;
      headings.push({
        id,
        level: node.attrs.level as number,
        text: text || "Untitled",
        pos,
        wordCount: 0, // calculated below
      });
    }
  });

  // Calculate word count per section (words between this heading and the next)
  for (let i = 0; i < headings.length; i++) {
    const start = headings[i]!.pos;
    const end = i + 1 < headings.length ? headings[i + 1]!.pos : doc.content.size;

    let sectionText = "";
    doc.nodesBetween(start, end, (node) => {
      if (node.isText) {
        sectionText += node.text + " ";
      }
    });

    const words = sectionText.trim().split(/\s+/).filter(Boolean).length;
    headings[i]!.wordCount = words;
  }

  return headings;
}

interface DocumentOutlineProps {
  editor: Editor;
}

export function DocumentOutline({ editor }: DocumentOutlineProps) {
  const headings = useMemo(() => {
    return extractHeadings(editor);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, editor.state.doc]);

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
      <div className="flex flex-col items-center justify-center py-8 text-foreground-secondary/50">
        <List size={20} strokeWidth={1.5} className="mb-2 opacity-50" />
        <p className="text-xs text-center px-4">
          Add headings to your document to see the outline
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
            "text-foreground-secondary hover:bg-foreground/5 hover:text-foreground group"
          )}
          style={{ paddingLeft: `${(heading.level - 1) * 12 + 8}px` }}
        >
          <ChevronRight size={10} className="shrink-0 opacity-40" />
          <span className="flex-1 truncate">{heading.text}</span>
          <span className="text-[10px] text-foreground-secondary/30 group-hover:text-foreground-secondary/50 tabular-nums">
            {heading.wordCount}w
          </span>
        </button>
      ))}
    </div>
  );
}
