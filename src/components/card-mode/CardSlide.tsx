import { useRef, useState, useCallback, useMemo } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import type { Editor } from "@tiptap/core";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  Settings2,
  GripVertical,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
} from "lucide-react";
import { useTranslation } from "react-i18next";

import { getCardExtensions } from "./cardExtensions";
import { useAutoFitFont } from "./useAutoFitFont";
import type {
  CardSettings,
  SlideData,
  SlideOverrides,
  TextAlignment,
} from "./types";
import { LINE_HEIGHT_VALUES, PARAGRAPH_GAP_VALUES } from "./types";

import "./card-mode.css";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Relative luminance of a hex color (sRGB). Returns 0–1. */
function hexLuminance(hex: string): number {
  const raw = hex.replace("#", "");
  const r = parseInt(raw.substring(0, 2), 16) / 255;
  const g = parseInt(raw.substring(2, 4), 16) / 255;
  const b = parseInt(raw.substring(4, 6), 16) / 255;

  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);

  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/** Pick a contrasting text color for the given background hex. */
function contrastText(bg: string): string {
  return hexLuminance(bg) < 0.5 ? "#ffffff" : "#1a1a1a";
}

/** Build the CSS background value from CardSettings.background. */
function cardBackground(bg: CardSettings["background"]): string {
  if (bg.type === "gradient" && bg.gradient) {
    return `linear-gradient(${bg.gradient.direction}, ${bg.gradient.from}, ${bg.gradient.to})`;
  }
  return bg.color;
}

/** Dominant color used for text contrast decisions. */
function dominantColor(bg: CardSettings["background"]): string {
  if (bg.type === "gradient" && bg.gradient) {
    // Use the average of from/to for a rough luminance check
    return bg.gradient.from;
  }
  return bg.color;
}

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
  onOverridesChange: (id: string, overrides: SlideOverrides) => void;
  onDelete?: (id: string) => void;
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
  onOverridesChange,
}: CardSlideProps) {
  const { t } = useTranslation();
  const textZoneRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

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
  const lineHeight = LINE_HEIGHT_VALUES[settings.spacing.lineHeight];
  const paragraphGap = PARAGRAPH_GAP_VALUES[settings.spacing.paragraphGap];
  const margins = settings.safeMargins;

  // ---- Page number helpers ----

  const pageNumberEnabled = settings.pageNumber.enabled;
  const pageNumberStr =
    settings.pageNumber.format === "current/total"
      ? `${index + 1}/${totalSlides}`
      : `${index + 1}`;
  const pnPos = settings.pageNumber.position; // e.g. "top-left"
  const pnInHeader = pnPos.startsWith("top");
  const pnInFooter = pnPos.startsWith("bottom");
  const pnOnLeft = pnPos.endsWith("left");

  // Show header zone if header is enabled (and not hidden by override) OR page number is top-positioned
  const showHeader =
    (settings.header.enabled && !hideHeader) ||
    (pageNumberEnabled && pnInHeader);
  const showFooter =
    (settings.footer.enabled && !hideFooter) ||
    (pageNumberEnabled && pnInFooter);

  // ---- Override helpers ----

  const handleOverride = useCallback(
    (patch: Partial<SlideOverrides>) => {
      onOverridesChange(slide.id, { ...slide.overrides, ...patch });
    },
    [onOverridesChange, slide.id, slide.overrides],
  );

  const setAlignment = useCallback(
    (a: TextAlignment) => handleOverride({ alignment: a }),
    [handleOverride],
  );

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

  // ---- Alignment button helper ----

  const alignmentButtons: { value: TextAlignment; icon: typeof AlignLeft }[] = [
    { value: "left", icon: AlignLeft },
    { value: "center", icon: AlignCenter },
    { value: "right", icon: AlignRight },
    { value: "justify", icon: AlignJustify },
  ];

  return (
    <div
      className="card-slide"
      style={{
        aspectRatio,
        background,
        color: textColor,
      }}
    >
      {/* Drag handle */}
      <div className="card-drag-handle">
        <GripVertical size={16} />
      </div>

      {/* Font size badge */}
      <div className="card-font-badge">{Math.round(currentFontSize)}px</div>

      {/* Per-slide settings menu */}
      <div className="card-slide-actions">
        <DropdownMenu.Root open={menuOpen} onOpenChange={setMenuOpen}>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              style={{
                background: "rgba(0,0,0,0.12)",
                border: "none",
                borderRadius: 4,
                padding: 4,
                cursor: "pointer",
                color: textColor,
                display: "flex",
                alignItems: "center",
              }}
            >
              <Settings2 size={14} />
            </button>
          </DropdownMenu.Trigger>

          <DropdownMenu.Portal>
            <DropdownMenu.Content
              side="bottom"
              align="end"
              sideOffset={4}
              style={{
                background: "var(--bg-primary, #fff)",
                color: "var(--text-primary, #1a1a1a)",
                border: "1px solid var(--border-primary, #e0e0e0)",
                borderRadius: 8,
                padding: 12,
                minWidth: 220,
                boxShadow: "0 4px 20px rgba(0,0,0,0.15)",
                zIndex: 100,
              }}
              onCloseAutoFocus={(e) => e.preventDefault()}
            >
              {/* Title text */}
              <label
                style={{
                  display: "block",
                  fontSize: 11,
                  fontWeight: 500,
                  marginBottom: 4,
                }}
              >
                {t("cardMode.overrides.title", "Title")}
              </label>
              <input
                type="text"
                value={titleText}
                placeholder={settings.header.text || t("cardMode.overrides.titlePlaceholder", "Slide title…")}
                onChange={(e) => handleOverride({ title: e.target.value })}
                style={{
                  width: "100%",
                  padding: "4px 8px",
                  fontSize: 12,
                  borderRadius: 4,
                  border: "1px solid var(--border-primary, #e0e0e0)",
                  background: "var(--bg-secondary, #f5f5f5)",
                  color: "var(--text-primary, #1a1a1a)",
                  marginBottom: 10,
                  boxSizing: "border-box",
                }}
              />

              {/* Alignment */}
              <label
                style={{
                  display: "block",
                  fontSize: 11,
                  fontWeight: 500,
                  marginBottom: 4,
                }}
              >
                {t("cardMode.overrides.alignment", "Alignment")}
              </label>
              <div
                style={{
                  display: "flex",
                  gap: 2,
                  marginBottom: 10,
                }}
              >
                {alignmentButtons.map(({ value, icon: Icon }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setAlignment(value)}
                    style={{
                      flex: 1,
                      padding: "4px 0",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: 4,
                      border: "1px solid",
                      borderColor:
                        alignment === value
                          ? "var(--accent, #3b82f6)"
                          : "var(--border-primary, #e0e0e0)",
                      background:
                        alignment === value
                          ? "var(--accent, #3b82f6)"
                          : "transparent",
                      color:
                        alignment === value
                          ? "#fff"
                          : "var(--text-primary, #1a1a1a)",
                      cursor: "pointer",
                    }}
                  >
                    <Icon size={14} />
                  </button>
                ))}
              </div>

              {/* Body font */}
              <label
                style={{
                  display: "block",
                  fontSize: 11,
                  fontWeight: 500,
                  marginBottom: 4,
                }}
              >
                {t("cardMode.overrides.bodyFont", "Body font")}
              </label>
              <input
                type="text"
                value={bodyFont}
                onChange={(e) => handleOverride({ bodyFont: e.target.value })}
                style={{
                  width: "100%",
                  padding: "4px 8px",
                  fontSize: 12,
                  borderRadius: 4,
                  border: "1px solid var(--border-primary, #e0e0e0)",
                  background: "var(--bg-secondary, #f5f5f5)",
                  color: "var(--text-primary, #1a1a1a)",
                  marginBottom: 10,
                  boxSizing: "border-box",
                }}
              />

              <DropdownMenu.Separator
                style={{
                  height: 1,
                  background: "var(--border-primary, #e0e0e0)",
                  margin: "4px 0 8px",
                }}
              />

              {/* Hide header toggle */}
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  fontSize: 12,
                  marginBottom: 6,
                  cursor: "pointer",
                }}
              >
                {t("cardMode.overrides.hideHeader", "Hide header")}
                <input
                  type="checkbox"
                  checked={hideHeader}
                  onChange={(e) =>
                    handleOverride({ hideHeader: e.target.checked })
                  }
                />
              </label>

              {/* Hide footer toggle */}
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                {t("cardMode.overrides.hideFooter", "Hide footer")}
                <input
                  type="checkbox"
                  checked={hideFooter}
                  onChange={(e) =>
                    handleOverride({ hideFooter: e.target.checked })
                  }
                />
              </label>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>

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
          style={{
            fontSize: `${currentFontSize}px`,
            fontFamily: bodyFont,
            lineHeight,
            textAlign: alignment,
            ["--paragraph-gap" as string]: `${paragraphGap}px`,
          }}
        >
          {editor && <EditorContent editor={editor} />}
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
  );
}
