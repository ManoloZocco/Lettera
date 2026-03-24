import { useTranslation } from "react-i18next";
import type { CardSettings, SlideData } from "./types";
import { ASPECT_RATIO_SIZES } from "./types";

// ---------------------------------------------------------------------------
// Helpers (duplicated from CardSlide to avoid coupling)
// ---------------------------------------------------------------------------

function hexLuminance(hex: string): number {
  const raw = hex.replace("#", "");
  const r = parseInt(raw.substring(0, 2), 16) / 255;
  const g = parseInt(raw.substring(2, 4), 16) / 255;
  const b = parseInt(raw.substring(4, 6), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastText(bg: string): string {
  return hexLuminance(bg) < 0.5 ? "#ffffff" : "#1a1a1a";
}

function cardBackground(bg: CardSettings["background"]): string {
  if (bg.type === "gradient" && bg.gradient) {
    return `linear-gradient(${bg.gradient.direction}, ${bg.gradient.from}, ${bg.gradient.to})`;
  }
  return bg.color;
}

function dominantColor(bg: CardSettings["background"]): string {
  if (bg.type === "gradient" && bg.gradient) return bg.gradient.from;
  return bg.color;
}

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

/** Width of each thumbnail cell in px (natural render size before CSS scaling). */
const THUMB_NATURAL_WIDTH = 540;

/** Visual width of the thumbnail container shown in the grid. */
const THUMB_DISPLAY_WIDTH = 200;

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function CardPanorama({ slides, settings, onSelectSlide }: CardPanoramaProps) {
  const { t } = useTranslation();

  const { width: exportW, height: exportH } = ASPECT_RATIO_SIZES[settings.aspectRatio];
  const aspectRatioCss = settings.aspectRatio.replace(":", "/");

  // The thumbnail is rendered at THUMB_NATURAL_WIDTH px wide, then scaled down.
  // Scale factor: how much smaller the display is vs the natural render size.
  const scale = THUMB_DISPLAY_WIDTH / THUMB_NATURAL_WIDTH;

  // Natural height based on the aspect ratio
  const naturalHeight = Math.round(THUMB_NATURAL_WIDTH * (exportH / exportW));
  // Display height after scale
  const displayHeight = Math.round(naturalHeight * scale);

  const background = cardBackground(settings.background);
  const textColor = contrastText(dominantColor(settings.background));
  const margins = settings.safeMargins;

  if (slides.length === 0) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 48,
          color: "var(--text-secondary, #888)",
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
          gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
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
            background={background}
            textColor={textColor}
            margins={margins}
            scale={scale}
            naturalWidth={THUMB_NATURAL_WIDTH}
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
  background: string;
  textColor: string;
  margins: CardSettings["safeMargins"];
  scale: number;
  naturalWidth: number;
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
  background,
  textColor,
  margins,
  scale,
  naturalWidth,
  naturalHeight,
  displayHeight,
  onSelect,
  totalSlides,
}: ThumbnailCellProps) {
  const { t } = useTranslation();

  const bodyFont = slide.overrides?.bodyFont ?? settings.fonts.body;

  // Page number string (shown in preview if enabled)
  const pageNumberStr =
    settings.pageNumber.format === "current/total"
      ? `${index + 1}/${totalSlides}`
      : `${index + 1}`;
  const pnPos = settings.pageNumber.position;
  const pnInHeader = pnPos.startsWith("top");
  const pnInFooter = pnPos.startsWith("bottom");
  const pnOnLeft = pnPos.endsWith("left");

  const hideHeader = slide.overrides?.hideHeader ?? false;
  const hideFooter = slide.overrides?.hideFooter ?? false;
  const titleText = slide.overrides?.title ?? "";

  const showHeader =
    (settings.header.enabled && !hideHeader) ||
    (settings.pageNumber.enabled && pnInHeader);
  const showFooter =
    (settings.footer.enabled && !hideFooter) ||
    (settings.pageNumber.enabled && pnInFooter);

  const headerText = titleText || settings.header.text;

  return (
    <button
      type="button"
      onClick={onSelect}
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
        // Fixed display height so the grid rows are consistent
        height: displayHeight,
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLElement).style.borderColor =
          "var(--accent, #3b82f6)";
        (e.currentTarget as HTMLElement).style.boxShadow =
          "0 4px 16px rgba(0,0,0,0.18)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.borderColor = "transparent";
        (e.currentTarget as HTMLElement).style.boxShadow = "none";
      }}
    >
      {/* Scaled-down card preview */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: naturalWidth,
          height: naturalHeight,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
          pointerEvents: "none",
          userSelect: "none",
        }}
      >
        {/* Card surface */}
        <div
          style={{
            width: naturalWidth,
            height: naturalHeight,
            aspectRatio: aspectRatioCss,
            background,
            color: textColor,
            borderRadius: Math.round(4 / scale),
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            boxSizing: "border-box",
            padding: `${margins.top}px ${margins.right}px ${margins.bottom}px ${margins.left}px`,
          }}
        >
          {/* Header zone */}
          {showHeader && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexShrink: 0,
                fontSize: 11,
                opacity: 0.7,
                minHeight: 20,
                fontFamily: settings.header.font,
              }}
            >
              {pnOnLeft && settings.pageNumber.enabled && pnInHeader ? (
                <>
                  {settings.pageNumber.enabled && <span>{pageNumberStr}</span>}
                  {settings.header.enabled && !hideHeader && headerText && (
                    <span>{headerText}</span>
                  )}
                </>
              ) : (
                <>
                  {settings.header.enabled && !hideHeader && headerText && (
                    <span>{headerText}</span>
                  )}
                  {settings.pageNumber.enabled && pnInHeader && (
                    <span>{pageNumberStr}</span>
                  )}
                </>
              )}
            </div>
          )}

          {/* Main content */}
          <div
            style={{
              flex: 1,
              overflow: "hidden",
              fontSize: settings.fontSize,
              fontFamily: bodyFont,
              textAlign: slide.overrides?.alignment ?? settings.alignment,
            }}
            // eslint-disable-next-line react/no-danger
            dangerouslySetInnerHTML={{ __html: slide.content }}
          />

          {/* Footer zone */}
          {showFooter && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexShrink: 0,
                fontSize: 11,
                opacity: 0.7,
                minHeight: 20,
                fontFamily: settings.footer.font,
              }}
            >
              {pnOnLeft && settings.pageNumber.enabled && pnInFooter ? (
                <>
                  {settings.pageNumber.enabled && <span>{pageNumberStr}</span>}
                  {settings.footer.enabled && !hideFooter && settings.footer.text && (
                    <span>{settings.footer.text}</span>
                  )}
                </>
              ) : (
                <>
                  {settings.footer.enabled && !hideFooter && settings.footer.text && (
                    <span>{settings.footer.text}</span>
                  )}
                  {settings.pageNumber.enabled && pnInFooter && (
                    <span>{pageNumberStr}</span>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Slide number badge */}
      <div
        style={{
          position: "absolute",
          bottom: 6,
          right: 6,
          background: "rgba(0,0,0,0.55)",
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
    </button>
  );
}
