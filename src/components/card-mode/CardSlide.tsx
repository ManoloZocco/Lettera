import { useRef, useMemo, useEffect } from "react";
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
import { LINE_HEIGHT_VALUES } from "./types";
import { cardLayoutVars, cardMetaZones } from "./card-layout";
import { useAutoFitFontSize } from "./useCardAutoFit";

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
  /** Reports the auto-fitted font size (null = renders at the global size). */
  onFontSizeFit?: (id: string, fontSize: number | null) => void;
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
  onFontSizeFit,
  dragHandleProps,
}: CardSlideProps) {
  const { t } = useTranslation();
  const textZoneRef = useRef<HTMLDivElement>(null);

  // Effective values (per-slide overrides win)
  const alignment: TextAlignment =
    slide.overrides?.alignment ?? settings.alignment;
  const bodyFont = slide.overrides?.bodyFont ?? settings.fonts.body;
  const hideHeader = slide.overrides?.hideHeader ?? false;
  const hideFooter = slide.overrides?.hideFooter ?? false;
  const titleText = slide.overrides?.title ?? "";

  // ---- Auto-fit ----
  // The text always starts from the global size and is shrunk (never below
  // fontSizeMin) only as much as needed to stay inside the safe area.
  const zones = cardMetaZones(settings, { hideHeader, hideFooter, title: titleText });

  const fitSignature = [
    slide.content,
    settings.fontSize,
    settings.fontSizeMin,
    settings.aspectRatio,
    settings.spacing.lineHeight,
    settings.spacing.paragraphGap,
    settings.safeMargins.top,
    settings.safeMargins.bottom,
    settings.safeMargins.left,
    settings.safeMargins.right,
    bodyFont,
    zones.showHeader,
    zones.showFooter,
  ].join("|");

  const { fontSize: currentFontSize, isOverflowing } = useAutoFitFontSize(
    textZoneRef,
    settings.fontSize,
    settings.fontSizeMin,
    fitSignature,
    slide.overrides?.fontSize,
  );

  // Persist the fitted size so export, panorama and the saved file agree.
  useEffect(() => {
    if (!onFontSizeFit) return;
    const fitted = currentFontSize === settings.fontSize ? null : currentFontSize;
    if ((slide.overrides?.fontSize ?? null) === fitted) return;
    onFontSizeFit(slide.id, fitted);
  }, [currentFontSize, settings.fontSize, slide.id, slide.overrides?.fontSize, onFontSizeFit]);

  // Keep the card scrolled to the top while it is not being edited.
  useEffect(() => {
    const el = textZoneRef.current;
    if (!el) return;
    const editorEl = el.querySelector(".tiptap");
    if (editorEl?.classList.contains("ProseMirror-focused")) return;
    el.scrollTop = 0;
    if (editorEl) editorEl.scrollTop = 0;
  }, [currentFontSize, fitSignature]);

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

  // ---- Page number helpers ----

  const pageNumberStr =
    settings.pageNumber.format === "current/total"
      ? `${index + 1}/${totalSlides}`
      : `${index + 1}`;
  const {
    showHeader,
    showFooter,
    headerText,
    footerText,
    pnInHeader,
    pnInFooter,
    pnOnLeft,
    pageNumberEnabled,
  } = zones;

  // ---- Render helpers ----

  const renderPageNumber = (zone: "header" | "footer") => {
    if (!pageNumberEnabled) return null;
    if (zone === "header" && !pnInHeader) return null;
    if (zone === "footer" && !pnInFooter) return null;
    return <span className="card-page-number">{pageNumberStr}</span>;
  };

  const renderHeaderContent = () => {
    if (!settings.header.enabled || hideHeader || !headerText) return null;
    return (
      <span className="card-meta-text" style={{ fontFamily: settings.header.font }}>
        {headerText}
      </span>
    );
  };

  const renderFooterContent = () => {
    if (!settings.footer.enabled || hideFooter || !footerText) return null;
    return (
      <span className="card-meta-text" style={{ fontFamily: settings.footer.font }}>
        {footerText}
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
          ...cardLayoutVars(settings, currentFontSize),
        }}
      >
        {/* Inner container: its padding is the safe area (Instagram-style),
            so header, text and footer are never glued to the card border. */}
        <div className="card-slide-inner">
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
              fontFamily: bodyFont,
              lineHeight,
              ["--card-font-size" as string]: currentFontSize,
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

      {/* Overflow: the text is already at the minimum size and still does not
          fit — offer to redistribute. Rendered outside the (clipped) card. */}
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
    </div>
  );
}
