import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { Editor } from "@tiptap/react";
import { List, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";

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
        text: node.textContent,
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

  // Re-extract headings whenever the editor's identity changes (tab switch) or it
  // fires an "update" event. `version` bumps on each update; useMemo derives the
  // fresh list. This avoids calling setState synchronously inside useEffect.
  const [version, setVersion] = useState(0);
  const activeHeadingId = useAppStore((s) => s.activeHeadingId);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  useEffect(() => {
    const handleUpdate = () => setVersion((v) => v + 1);
    editor.on("update", handleUpdate);
    return () => {
      editor.off("update", handleUpdate);
    };
  }, [editor]);

  const headings = useMemo(
    () => extractHeadings(editor),
    // `version` is part of the identity even though it's unused inside the callback
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [editor, version]
  );

  // Precompute which H2 rows have deeper children (H3+) so we can show chevrons only
  // where collapse makes sense.
  const h2HasChildren = useMemo(() => {
    const map = new Map<string, boolean>();
    for (let i = 0; i < headings.length; i++) {
      const h = headings[i]!;
      if (h.level !== 2) continue;
      let hasChild = false;
      for (let j = i + 1; j < headings.length; j++) {
        const next = headings[j]!;
        if (next.level <= 2) break;
        if (next.level >= 3) {
          hasChild = true;
          break;
        }
      }
      map.set(h.id, hasChild);
    }
    return map;
  }, [headings]);

  // Determine which headings are hidden because a parent H2 is collapsed.
  const hiddenIds = useMemo(() => {
    const hidden = new Set<string>();
    let collapsingParent: string | null = null;
    for (const h of headings) {
      if (h.level <= 2) {
        collapsingParent = collapsed.has(h.id) && h.level === 2 ? h.id : null;
        continue;
      }
      if (collapsingParent) hidden.add(h.id);
    }
    return hidden;
  }, [headings, collapsed]);

  const scrollToHeading = (pos: number) => {
    editor.chain().focus().setTextSelection(pos + 1).run();

    // Scroll the heading into view
    const { view } = editor;
    const coords = view.coordsAtPos(pos + 1);
    const editorEl = view.dom.closest(".overflow-y-auto");
    if (editorEl) {
      const rect = editorEl.getBoundingClientRect();
      const scrollTop = coords.top - rect.top - 80;
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      editorEl.scrollBy({ top: scrollTop, behavior: reduceMotion ? "auto" : "smooth" });
    }
  };

  const toggleCollapsed = (id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (headings.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
        <List size={20} strokeWidth={1.5} aria-hidden="true" className="mb-2 opacity-50" />
        <p className="text-xs text-center px-4">
          {t("sidebar.outlineEmpty")}
        </p>
      </div>
    );
  }

  return (
    <nav aria-label={t("sidebar.outline")} className="py-1">
      <ul>
      {headings.map((heading) => {
        if (hiddenIds.has(heading.id)) return null;
        const isActive = heading.id === activeHeadingId;
        const isCollapsible = heading.level === 2 && h2HasChildren.get(heading.id) === true;
        const isCollapsed = collapsed.has(heading.id);
        const headingLabel = heading.text || t("editor.untitled");
        return (
          <li
            key={heading.id}
            aria-level={heading.level}
            className="flex items-stretch"
            style={{ paddingLeft: `${(heading.level - 1) * 12 + 4}px` }}
          >
            {isCollapsible ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleCollapsed(heading.id);
                }}
                aria-label={t(isCollapsed ? "sidebar.outlineExpand" : "sidebar.outlineCollapse", { title: headingLabel })}
                aria-expanded={!isCollapsed}
                className="flex items-center justify-center w-6 shrink-0 text-muted-foreground hover:text-foreground"
              >
                <ChevronRight
                  size={10}
                  aria-hidden="true"
                  className={cn(
                    "transition-transform",
                    !isCollapsed && "rotate-90"
                  )}
                />
              </button>
            ) : (
              <span aria-hidden="true" className="flex items-center justify-center w-6 shrink-0">
                <ChevronRight size={10} className="opacity-40" aria-hidden="true" />
              </span>
            )}
            <button
              onClick={() => scrollToHeading(heading.pos)}
              aria-current={isActive ? "true" : undefined}
              className={cn(
                "flex-1 flex items-center gap-1.5 px-2 py-1 rounded-md text-left text-xs transition-colors group",
                isActive
                  ? "bg-primary/10 text-foreground"
                  : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
              )}
            >
              <span className="flex-1 truncate">{headingLabel}</span>
              <span aria-hidden="true" className="text-caption tabular-nums text-muted-foreground">
                {heading.wordCount}w
              </span>
              <span className="sr-only">{`, ${heading.wordCount} ${t("common.words")}`}</span>
            </button>
          </li>
        );
      })}
      </ul>
    </nav>
  );
}
