import { useRef, useMemo } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import type { Editor } from "@tiptap/core";
import { GripVertical } from "lucide-react";
import { useTranslation } from "react-i18next";
import { BubbleToolbar } from "@/components/editor/BubbleToolbar";
import { cn } from "@/lib/utils";

import { getCardExtensions } from "./cardExtensions";
import { useAutoFitFont } from "./useAutoFitFont";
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

  // Auto-fit font
  const { currentFontSize, recalculate } = useAutoFitFont(textZoneRef, {
    maxFontSize: settings.fontSize,
    minFontSize: settings.fontSizeMin,
  });

  // TipTap editor
  const extensions = useMemo(
    () => getCardExtensions(t("cardMode.placeholder", "Start writing…")),
    [t],
  );

  const editor = useEditor({
    extensions,
    content: slide.content,
    onUpdate: ({ editor: ed }) => {
      recalculate();
      onContentChange(slide.id, ed.getHTML());
    },
    onFocus: ({ editor: ed }) => {
      onFocus(slide.id, ed);
    },
    onBlur: () => {
      onBlur();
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
    return <span>{pageNumberStr}</span>;
  };

  const renderHeaderContent = () => {
    if (!settings.header.enabled || hideHeader) return null;
    const text = titleText || settings.header.text;
    if (!text) return null;
    return (
      <span style={{ fontFamily: settings.header.font }}>{text}</span>
    );
  };

  const renderFooterContent = () => {
    if (!settings.footer.enabled || hideFooter) return null;
    const text = settings.footer.text;
    if (!text) return null;
    return (
      <span style={{ fontFamily: settings.footer.font }}>{text}</span>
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

      {/* Card */}
      <div
        id={`card-slide-${slide.id}`}
        className={cn(
          "card-slide", 
          currentFontSize <= settings.fontSizeMin + 1 && "ring-2 ring-red-500/60 shadow-[0_0_15px_rgba(239,68,68,0.3)] transition-all duration-300"
        )}
        style={{
          aspectRatio,
          background,
          color: textColor,
          ["--card-selection-bg" as string]: selColor,
        }}
      >
        {currentFontSize <= settings.fontSizeMin + 1 && (
          <div className="absolute -bottom-7 left-0 right-0 flex justify-center pointer-events-none">
            <span className="bg-red-500/90 text-white text-[10px] uppercase font-medium px-2 py-0.5 rounded shadow-sm">
              {t("cardMode.spaceWarning", "Spazio in esaurimento")}
            </span>
          </div>
        )}
        {/* Inner container with safe margins */}
        <div
          className="card-slide-inner"
          style={{
            padding: `${margins.top}px ${margins.right}px ${margins.bottom}px ${margins.left}px`,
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
