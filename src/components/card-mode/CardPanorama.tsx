import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { CardSettings, SlideData, TextAlignment } from "./types";
import { LINE_HEIGHT_VALUES } from "./types";
import { CARD_REF_WIDTH, cardLayoutVars, cardMetaZones } from "./card-layout";

import "./card-mode.css";

import { contrastText, cardBackground, dominantColor } from "./card-utils";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface CardPanoramaProps {
  slides: SlideData[];
  settings: CardSettings;
  onSelectSlide: (index: number) => void;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Must match .card-slide max-width in card-mode.css */
const CARD_RENDER_WIDTH = CARD_REF_WIDTH;

/** Displayed width of each thumbnail in the grid. */
const THUMB_DISPLAY_WIDTH = 200;

/** The first words of a card, as plain text: what names its thumbnail. */
function cardSnippet(html: string): string {
  const text = new DOMParser().parseFromString(html || "", "text/html").body.textContent ?? "";
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > 60 ? `${flat.slice(0, 60)}…` : flat;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function CardPanorama({ slides, settings, onSelectSlide }: CardPanoramaProps) {
  const { t } = useTranslation();

  const aspectRatioCss = settings.aspectRatio.replace(":", "/");
  const scale = THUMB_DISPLAY_WIDTH / CARD_RENDER_WIDTH;

  // Compute the natural height from the aspect ratio so we can size the
  // outer button container to match the scaled-down card exactly.
  const [aw = 9, ah = 16] = settings.aspectRatio.split(":").map(Number);
  const naturalHeight = Math.round(CARD_RENDER_WIDTH * (ah / aw));
  const displayHeight = Math.round(naturalHeight * scale);

  if (slides.length === 0) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 48,
          color: "var(--muted-foreground)",
          fontSize: 14,
        }}
      >
        {t("cardMode.panorama.empty", "No cards yet.")}
      </div>
    );
  }

  return (
    <div
      style={{
        padding: 24,
        overflowY: "auto",
        height: "100%",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(auto-fill, minmax(${THUMB_DISPLAY_WIDTH}px, 1fr))`,
          gap: 16,
        }}
      >
        {slides.map((slide, index) => (
          <ThumbnailCell
            key={slide.id}
            slide={slide}
            index={index}
            settings={settings}
            aspectRatioCss={aspectRatioCss}
            scale={scale}
            naturalHeight={naturalHeight}
            displayHeight={displayHeight}
            onSelect={() => onSelectSlide(index)}
            totalSlides={slides.length}
          />
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// ThumbnailCell
// ---------------------------------------------------------------------------

interface ThumbnailCellProps {
  slide: SlideData;
  index: number;
  settings: CardSettings;
  aspectRatioCss: string;
  scale: number;
  naturalHeight: number;
  displayHeight: number;
  onSelect: () => void;
  totalSlides: number;
}

function ThumbnailCell({
  slide,
  index,
  settings,
  aspectRatioCss,
  scale,
  naturalHeight,
  displayHeight,
  onSelect,
  totalSlides,
}: ThumbnailCellProps) {
  const { t } = useTranslation();
  const textZoneRef = useRef<HTMLDivElement>(null);
  const [hasOverflow, setHasOverflow] = useState(false);

  // Detect overflow inside the thumbnail. Since transform:scale does not affect
  // scrollHeight/clientHeight, this works identically for scaled-down thumbs.
  useEffect(() => {
    const check = () => {
      const el = textZoneRef.current;
      if (!el) return;
      // The `.tiptap` child is the flex item that gets stretched here, so the
      // clipping happens inside it rather than on the zone itself.
      const inner = el.querySelector<HTMLElement>(".tiptap");
      setHasOverflow(
        el.scrollHeight > el.clientHeight + 2 ||
          (!!inner && inner.scrollHeight > inner.clientHeight + 2),
      );
    };
    const timer = setTimeout(check, 80);
    return () => clearTimeout(timer);
  }, [
    slide.content,
    settings.fontSize,
    slide.overrides?.fontSize,
    settings.spacing.lineHeight,
    settings.spacing.paragraphGap,
    settings.safeMargins,
    settings.aspectRatio,
    settings.header.enabled,
    settings.footer.enabled,
  ]);

  // Per-slide overrides (same logic as CardSlide)
  const alignment: TextAlignment =
    slide.overrides?.alignment ?? settings.alignment;
  const bodyFont = slide.overrides?.bodyFont ?? settings.fonts.body;
  const hideHeader = slide.overrides?.hideHeader ?? false;
  const hideFooter = slide.overrides?.hideFooter ?? false;
  const titleText = slide.overrides?.title ?? "";

  const background = cardBackground(settings.background);
  const textColor = contrastText(dominantColor(settings.background));
  const lineHeight = LINE_HEIGHT_VALUES[settings.spacing.lineHeight];
  const fontSize = slide.overrides?.fontSize ?? settings.fontSize;

  // Page number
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
  } = cardMetaZones(settings, { hideHeader, hideFooter, title: titleText });

  // Render helpers (mirror CardSlide)
  const renderPageNumber = (zone: "header" | "footer") => {
    if (!pageNumberEnabled) return null;
    if (zone === "header" && !pnInHeader) return null;
    if (zone === "footer" && !pnInFooter) return null;
    return <span className="card-page-number">{pageNumberStr}</span>;
  };

  const renderHeaderContent = () => {
    if (!settings.header.enabled || hideHeader) return null;
    if (!headerText) return null;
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
    <button
      type="button"
      onClick={onSelect}
      // The thumbnail's whole text would otherwise become the button's name.
      aria-label={t("cardMode.panorama.cardName", {
        n: index + 1,
        text: cardSnippet(slide.content) || t("cardMode.panorama.emptyCard"),
      })}
      title={t("cardMode.panorama.goToSlide", "Go to card {{n}}", { n: index + 1 })}
      style={{
        position: "relative",
        display: "block",
        width: "100%",
        cursor: "pointer",
        border: "2px solid transparent",
        borderRadius: 6,
        padding: 0,
        background: "transparent",
        transition: "border-color 0.15s, box-shadow 0.15s",
        overflow: "hidden",
        height: displayHeight,
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLElement).style.borderColor = "var(--primary)";
        (e.currentTarget as HTMLElement).style.boxShadow =
          "0 4px 16px rgba(0,0,0,0.18)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.borderColor = "transparent";
        (e.currentTarget as HTMLElement).style.boxShadow = "none";
      }}
    >
      {/* Scaled-down card — uses same CSS classes as CardSlide */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: CARD_RENDER_WIDTH,
          height: naturalHeight,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
          pointerEvents: "none",
          userSelect: "none",
        }}
      >
        {/* .card-slide — identical structure to CardSlide */}
        <div
          className="card-slide"
          style={{
            maxWidth: "none",
            width: CARD_RENDER_WIDTH,
            aspectRatio: aspectRatioCss,
            background,
            color: textColor,
            ...cardLayoutVars(settings, fontSize),
          }}
        >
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

            {/* Main text zone — same classes as CardSlide */}
            <div
              ref={textZoneRef}
              className="card-zone-text"
              data-alignment={alignment}
              style={{
                fontFamily: bodyFont,
                lineHeight,
              }}
            >
              {/* .tiptap wrapper so card-mode.css paragraph rules apply */}
              <div
                className="tiptap"
                dangerouslySetInnerHTML={{ __html: slide.content }}
              />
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

      {/* Slide number badge */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          bottom: 6,
          right: 6,
          background: "rgba(0,0,0,0.7)",
          color: "#fff",
          fontSize: 10,
          fontWeight: 600,
          padding: "2px 6px",
          borderRadius: 4,
          lineHeight: 1.4,
          pointerEvents: "none",
          zIndex: 10,
        }}
      >
        {index + 1}
      </div>

      {/* Overflow indicator — small red dot shown when content exceeds the frame */}
      {hasOverflow && (
        <div
          className="card-panorama-overflow-dot"
          role="img"
          title={t("cardMode.overflow", "Content overflow")}
          aria-label={t("cardMode.overflow", "Content overflow")}
        />
      )}
    </button>
  );
}
