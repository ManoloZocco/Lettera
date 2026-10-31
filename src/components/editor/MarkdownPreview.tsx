import { useEffect, useCallback, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { EditorContent, useEditor } from "@tiptap/react";
import { Link2, Link2Off } from "lucide-react";
import { useAppStore, findTabInPanes } from "@/stores/app-store";
import { liveCodeText, onCodeScroll, onCodeTextChange } from "@/lib/code-view-registry";
import { markdownToRichTab } from "@/lib/markdown";
import { headingLines, previewScrollTop, type ScrollAnchor } from "@/lib/scroll-sync";
import { cn } from "@/lib/utils";
import { createDocumentExtensions } from "./document-extensions";
import { useEditorSurfaceStyle } from "./useEditorSurfaceStyle";

/** Updates of the source text are grouped: the preview renders at most once per this many milliseconds. */
const UPDATE_GROUP_MS = 150;

/** The headings of the rendered text, in document order. */
const HEADINGS = "h1, h2, h3, h4, h5, h6";

interface MarkdownPreviewProps {
  /** The code tab whose text is rendered. */
  sourceId: string;
  /** The file of the source tab, used to resolve relative image paths. */
  path: string;
}

/** The first visible line of the source, as its code view reported it last. */
interface SourcePosition {
  topLine: number;
  totalLines: number;
}

/**
 * Where each heading of the rendered text sits, paired in order with the
 * source lines of its headings. `top` is measured in the scroll coordinates
 * of `scroller`. Only the first `min(lines, headings)` pairs exist.
 */
function measureAnchors(scroller: HTMLElement, lines: number[]): ScrollAnchor[] {
  const origin = scroller.getBoundingClientRect().top;
  const elements = Array.from(scroller.querySelectorAll<HTMLElement>(HEADINGS));
  return lines.flatMap((line, i) => {
    const element = elements[i];
    if (!element) return [];
    return [{ line, top: element.getBoundingClientRect().top - origin + scroller.scrollTop }];
  });
}

/** The text to render for the source: the live text of its code view, else the stored content. Null when the tab is gone. */
function currentSourceText(sourceId: string): string | null {
  return (
    liveCodeText(sourceId) ??
    findTabInPanes(useAppStore.getState(), (t) => t.id === sourceId)?.tab.content ??
    null
  );
}

/**
 * A read-only rendering of the Markdown text of a code tab. The text is taken
 * from the code view showing the source when there is one, and from the store
 * otherwise. The preview never registers its editor, saves, or marks its tab
 * as edited.
 *
 * While the scroll link is on, the preview follows the scroll of the source
 * (never the other way round).
 */
export function MarkdownPreview({ sourceId, path }: MarkdownPreviewProps) {
  const { t } = useTranslation();
  const { style, className } = useEditorSurfaceStyle();
  // Null when the source tab is not in the store (it was closed).
  const storedText = useAppStore(
    (s) => findTabInPanes(s, (tab) => tab.id === sourceId)?.tab.content ?? null,
  );
  const scrollSync = useAppStore((s) => s.settings.markdownPreviewScrollSync);
  const setScrollSync = useAppStore((s) => s.setMarkdownPreviewScrollSync);
  const [text, setText] = useState<string>(() => liveCodeText(sourceId) ?? storedText ?? "");
  const headings = useMemo(() => headingLines(text), [text]);
  const extensions = useMemo(() => createDocumentExtensions({ placeholder: "", readOnly: true }), []);
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastStoredRef = useRef<string | null>(storedText);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Where the headings sit now.
  const anchorsRef = useRef<ScrollAnchor[]>([]);
  // The source position last reported; the preview returns to it after each rendering.
  const sourcePositionRef = useRef<SourcePosition | null>(null);

  const editor = useEditor({
    extensions,
    editable: false,
    content: "",
  });

  // Each change restarts the wait: a burst of changes renders once, with the text there is when the wait ends.
  const scheduleRender = useCallback(() => {
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      const next = currentSourceText(sourceId);
      if (next !== null) setText(next);
    }, UPDATE_GROUP_MS);
  }, [sourceId]);

  // Moves the container to the last source position reported, if there is one.
  const followSourcePosition = useCallback(() => {
    const scroller = scrollRef.current;
    const position = sourcePositionRef.current;
    if (!scroller || !position) return;
    scroller.scrollTop = previewScrollTop(
      position.topLine,
      position.totalLines,
      anchorsRef.current,
      scroller.scrollHeight,
      scroller.clientHeight,
    );
  }, []);

  // Measures the headings again, then follows the source. Runs after each rendering,
  // when the link is switched on, and when the size of the container or content changes.
  const syncLayout = useCallback(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    anchorsRef.current = measureAnchors(scroller, headings);
    followSourcePosition();
  }, [followSourcePosition, headings]);

  // Changes reported by the code view showing the source.
  useEffect(() => onCodeTextChange(sourceId, scheduleRender), [sourceId, scheduleRender]);

  // Changes of the stored content of the source (save, reload from disk).
  useEffect(() => {
    if (storedText === null || storedText === lastStoredRef.current) return;
    lastStoredRef.current = storedText;
    scheduleRender();
  }, [storedText, scheduleRender]);

  // A pending update is dropped on unmount.
  useEffect(
    () => () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    },
    [],
  );

  // Scroll of the source: remembered, and the preview follows it. Nothing listens
  // while the link is off, and the position is forgotten then, since the source may
  // move on unseen.
  useEffect(() => {
    if (!scrollSync) return;
    const off = onCodeScroll(sourceId, (topLine, totalLines) => {
      sourcePositionRef.current = { topLine, totalLines };
      followSourcePosition();
    });
    return () => {
      off();
      sourcePositionRef.current = null;
    };
  }, [scrollSync, sourceId, followSourcePosition]);

  // Renders the text, keeping the scroll position of the container.
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const scroller = scrollRef.current;
    const scrollTop = scroller?.scrollTop ?? 0;
    editor.commands.setContent(markdownToRichTab(text, path).content, { emitUpdate: false });
    if (scroller) scroller.scrollTop = scrollTop;
  }, [editor, text, path]);

  // After each rendering, while the link is on: the headings are measured again and the preview follows the source.
  useEffect(() => {
    if (scrollSync) syncLayout();
  }, [editor, text, path, scrollSync, syncLayout]);

  // Size changes of the container, and of the content (images load, text grows), move the headings.
  const sourceOpen = storedText !== null;
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scrollSync || !scroller || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => syncLayout());
    observer.observe(scroller);
    if (scroller.firstElementChild) observer.observe(scroller.firstElementChild);
    return () => observer.disconnect();
  }, [scrollSync, sourceOpen, syncLayout]);

  return (
    <div
      role="document"
      aria-label={t("markdownPreview.label")}
      data-testid="markdown-preview"
      className="flex-1 flex flex-col min-h-0 relative"
    >
      {storedText === null ? (
        <div className="flex-1 flex items-center justify-center">
          <span className="text-muted-foreground text-sm">{t("markdownPreview.sourceClosed")}</span>
        </div>
      ) : (
        <>
          <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-auto-hide relative">
            <div className={className} style={style}>
              <EditorContent editor={editor} />
            </div>
          </div>
          <button
            type="button"
            onClick={() => setScrollSync(!scrollSync)}
            aria-pressed={scrollSync}
            className={cn(
              "absolute top-2 right-4 z-10 p-1.5 rounded-md transition-colors",
              scrollSync
                ? "text-primary bg-primary/10 hover:bg-primary/15"
                : "text-muted-foreground hover:text-foreground hover:bg-foreground/10",
            )}
            aria-label={t("markdownPreview.scrollSync")}
            title={t("markdownPreview.scrollSync")}
          >
            {scrollSync ? <Link2 size={16} aria-hidden="true" /> : <Link2Off size={16} aria-hidden="true" />}
          </button>
        </>
      )}
    </div>
  );
}
