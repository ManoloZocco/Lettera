import { useRef, useMemo, useState, useEffect, useCallback } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import type { Editor } from "@tiptap/core";
import { GripVertical, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { BubbleToolbar } from "@/components/editor/BubbleToolbar";
import { cn } from "@/lib/utils";

import { getCardExtensions } from "./cardExtensions";
import type {
  CardSettings,
  SlideData,
  TextAlignment,
} from "./types";
import { LINE_HEIGHT_VALUES, PARAGRAPH_GAP_VALUES } from "./types";

import "./card-mode.css";

import { contrastText, cardBackground, dominantColor, selectionColor } from "./card-utils";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface CardSlideProps {
  slide: SlideData;
  settings: CardSettings;
  index: number;
  totalSlides: number;
  onContentChange: (id: string, html: string) => void;
  onFocus: (id: string, editor: Editor) => void;
  onBlur: () => void;
  onDelete?: (id: string) => void;
  onRequestRepaginate?: () => void;
  dragHandleProps?: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function CardSlide({
  slide,
  settings,
  index,
  totalSlides,
  onContentChange,
  onFocus,
  onBlur,
  onDelete,
  onRequestRepaginate,
  dragHandleProps,
}: CardSlideProps) {
  const { t } = useTranslation();
  const textZoneRef = useRef<HTMLDivElement>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);

  // Effective values (per-slide overrides win)
  const alignment: TextAlignment =
    slide.overrides?.alignment ?? settings.alignment;
  const bodyFont = slide.overrides?.bodyFont ?? settings.fonts.body;
  const hideHeader = slide.overrides?.hideHeader ?? false;
  const hideFooter = slide.overrides?.hideFooter ?? false;
  const titleText = slide.overrides?.title ?? "";

  // Font size: per-slide override wins, otherwise global
  const currentFontSize = slide.overrides?.fontSize ?? settings.fontSize;

  // Overflow detection — check if text zone content exceeds available height
  const checkOverflow = useCallback(() => {
    const el = textZoneRef.current;
    if (!el) return;
    
    // Ripristina lo scroll a 0 solo se l'editor non è focalizzato,
    // per permettere all'utente di digitare senza scatti visivi.
    const editorEl = el.querySelector(".tiptap");
    const isFocused = editorEl?.classList.contains("ProseMirror-focused");
    if (!isFocused) {
      el.scrollTop = 0;
      if (editorEl) editorEl.scrollTop = 0;
    }

    // Allow 2px tolerance for sub-pixel rendering
    setIsOverflowing(el.scrollHeight > el.clientHeight + 2);
  }, []);

  // Recheck overflow when settings that affect layout change
  useEffect(() => {
    // Small delay for DOM to settle after settings change
    const timer = setTimeout(checkOverflow, 100);
    return () => clearTimeout(timer);
  }, [currentFontSize, settings.spacing, settings.safeMargins, settings.aspectRatio, checkOverflow]);

  // TipTap editor
  const extensions = useMemo(
    () => getCardExtensions(t("cardMode.placeholder", "Start writing…")),
    [t],
  );

  const editor = useEditor({
    extensions,
    content: slide.content,
    onUpdate: ({ editor: ed }) => {
      onContentChange(slide.id, ed.getHTML());
      // Check overflow after a brief delay for render
      setTimeout(checkOverflow, 50);
    },
    onFocus: ({ editor: ed }) => {
      onFocus(slide.id, ed);
    },
    onBlur: () => {
      onBlur();
      // Ripristina lo scroll a 0 all'uscita dal focus per mostrare la card dall'inizio
      const el = textZoneRef.current;
      if (el) {
        el.scrollTop = 0;
        const editorEl = el.querySelector(".tiptap");
        if (editorEl) editorEl.scrollTop = 0;
      }
    },
  });

  // ---- Derived styles ----

  const aspectRatio = settings.aspectRatio.replace(":", "/");
  const background = cardBackground(settings.background);
  const textColor = contrastText(dominantColor(settings.background));
  const selColor = selectionColor(settings.background);
  const lineHeight = LINE_HEIGHT_VALUES[settings.spacing.lineHeight];
  const paragraphGap = PARAGRAPH_GAP_VALUES[settings.spacing.paragraphGap];
  const margins = settings.safeMargins;

  // ---- Page number helpers ----

  const pageNumberEnabled = settings.pageNumber.enabled;
  const pageNumberStr =
    settings.pageNumber.format === "current/total"
      ? `${index + 1}/${totalSlides}`
      : `${index + 1}`;
  const pnPos = settings.pageNumber.position;
  const pnInHeader = pnPos.startsWith("top");
  const pnInFooter = pnPos.startsWith("bottom");
  const pnOnLeft = pnPos.endsWith("left");

  const showHeader =
    (settings.header.enabled && !hideHeader) ||
    (pageNumberEnabled && pnInHeader);
  const showFooter =
    (settings.footer.enabled && !hideFooter) ||
    (pageNumberEnabled && pnInFooter);

  // ---- Render helpers ----

  const renderPageNumber = (zone: "header" | "footer") => {
    if (!pageNumberEnabled) return null;
    if (zone === "header" && !pnInHeader) return null;
    if (zone === "footer" && !pnInFooter) return null;
    return <span className="card-page-number">{pageNumberStr}</span>;
  };

  const renderHeaderContent = () => {
    if (!settings.header.enabled || hideHeader) return null;
    const text = titleText || settings.header.text;
    if (!text) return null;
    return (
      <span className="card-meta-text" style={{ fontFamily: settings.header.font }}>
        {text}
      </span>
    );
  };

  const renderFooterContent = () => {
    if (!settings.footer.enabled || hideFooter) return null;
    const text = settings.footer.text;
    if (!text) return null;
    return (
      <span className="card-meta-text" style={{ fontFamily: settings.footer.font }}>
        {text}
      </span>
    );
  };

  return (
    <div className="card-slide-wrapper">
      {/* Card number label (top-left, outside card) */}
      <div
        style={{
          position: "absolute",
          top: -18,
          left: 0,
          fontSize: 10,
          color: "rgba(255, 255, 255, 0.35)",
          fontVariantNumeric: "tabular-nums",
          pointerEvents: "none",
          userSelect: "none",
        }}
      >
        {index + 1}
      </div>

      {/* Font size badge (outside card, right side) */}
      <div
        className="card-font-badge"
        style={{
          position: "absolute",
          top: 4,
          right: -40,
          fontSize: 9,
          padding: "1px 5px",
          borderRadius: 3,
          background: "rgba(255,255,255,0.08)",
          color: "rgba(255,255,255,0.5)",
          pointerEvents: "none",
        }}
      >
        {Math.round(currentFontSize)}px
      </div>

      {/* Drag handle (outside card, left side) */}
      <div
        className="card-drag-handle"
        {...dragHandleProps}
        style={{
          position: "absolute",
          top: "50%",
          left: -28,
          transform: "translateY(-50%)",
          cursor: "grab",
          color: "rgba(255,255,255,0.6)",
        }}
      >
        <GripVertical size={16} />
      </div>

      {/* Delete button (outside card, top-right) */}
      {onDelete && (
        <button
          type="button"
          className="card-delete-btn"
          aria-label={t("cardMode.deleteCard", "Delete card")}
          title={t("cardMode.deleteCard", "Delete card")}
          onClick={(e) => {
            e.stopPropagation();
            onDelete(slide.id);
          }}
        >
          <Trash2 size={14} />
        </button>
      )}

      {/* Card */}
      <div
        id={`card-slide-${slide.id}`}
        className={cn(
          "card-slide", 
          isOverflowing && "ring-2 ring-red-500/60 shadow-[0_0_15px_rgba(239,68,68,0.3)] transition-all duration-300"
        )}
        style={{
          aspectRatio,
          background,
          color: textColor,
          ["--card-selection-bg" as string]: selColor,
        }}
      >
        {isOverflowing && (
          <div className="absolute -bottom-7 left-0 right-0 flex justify-center z-10">
            <button
              type="button"
              onClick={onRequestRepaginate}
              className="bg-red-500/90 hover:bg-red-600 text-white text-[10px] uppercase font-medium px-3 py-0.5 rounded shadow-sm cursor-pointer transition-colors"
            >
              {t("cardMode.redistribute", "Redistribuisci")}
            </button>
          </div>
        )}
        {/* Inner container with safe margins */}
        <div
          className="card-slide-inner"
          style={{
            ["--card-meta-inset-x" as string]: "12px",
            ["--card-meta-inset-y" as string]: "4px",
            ["--card-meta-inset-top" as string]: "6px",
            ["--card-meta-inset-bottom" as string]: "6px",
          }}
        >
          {/* Header zone */}
          {showHeader && (
            <div className="card-zone-header">
              {pnOnLeft && pageNumberEnabled && pnInHeader ? (
                <>
                  {renderPageNumber("header")}
                  {renderHeaderContent()}
                </>
              ) : (
                <>
                  {renderHeaderContent()}
                  {renderPageNumber("header")}
                </>
              )}
            </div>
          )}

          {/* Main text zone */}
          <div
            ref={textZoneRef}
            className="card-zone-text"
            data-alignment={alignment}
            style={{
              fontSize: `${currentFontSize}px`,
              fontFamily: bodyFont,
              lineHeight,
              ["--paragraph-gap" as string]: `${paragraphGap}px`,
              padding: `${margins.top}px ${margins.right}px ${margins.bottom}px ${margins.left}px`,
            }}
          >
            {editor && (
              <>
                <BubbleToolbar editor={editor} />
                <EditorContent editor={editor} />
              </>
            )}
          </div>

          {/* Footer zone */}
          {showFooter && (
            <div className="card-zone-footer">
              {pnOnLeft && pageNumberEnabled && pnInFooter ? (
                <>
                  {renderPageNumber("footer")}
                  {renderFooterContent()}
                </>
              ) : (
                <>
                  {renderFooterContent()}
                  {renderPageNumber("footer")}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
