import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import {
  ChevronLeft,
  ChevronRight,
  StickyNote,
  Timer,
  X,
} from "lucide-react";

import type { CardSettings, SlideData, TextAlignment } from "./types";
import { LINE_HEIGHT_VALUES, PARAGRAPH_GAP_VALUES } from "./types";
import {
  cardBackground,
  contrastText,
  dominantColor,
  selectionColor,
} from "./card-utils";

import "./card-mode.css";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Extract speaker notes from an HTML-comment of the form `<!-- notes: ... -->`.
 * The comment may appear anywhere in the slide HTML; everything between
 * `notes:` and the closing `-->` is returned as plain text.
 * Returns `{ cleanedHtml, notes }` where cleanedHtml has the notes comment removed.
 */
function extractNotes(html: string): { cleanedHtml: string; notes: string } {
  if (!html) return { cleanedHtml: html, notes: "" };
  const regex = /<!--\s*notes:\s*([\s\S]*?)\s*-->/i;
  const match = html.match(regex);
  if (!match) return { cleanedHtml: html, notes: "" };
  const notes = (match[1] ?? "").trim();
  const cleanedHtml = html.replace(regex, "").trim();
  return { cleanedHtml, notes };
}

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// ---------------------------------------------------------------------------
// Static slide renderer (read-only; no TipTap)
// ---------------------------------------------------------------------------

interface PresenterSlideProps {
  slide: SlideData;
  settings: CardSettings;
  index: number;
  totalSlides: number;
  cleanedHtml: string;
}

function PresenterSlide({
  slide,
  settings,
  index,
  totalSlides,
  cleanedHtml,
}: PresenterSlideProps) {
  const alignment: TextAlignment =
    slide.overrides?.alignment ?? settings.alignment;
  const bodyFont = slide.overrides?.bodyFont ?? settings.fonts.body;
  const hideHeader = slide.overrides?.hideHeader ?? false;
  const hideFooter = slide.overrides?.hideFooter ?? false;
  const titleText = slide.overrides?.title ?? "";

  const aspectRatio = settings.aspectRatio.replace(":", "/");
  const background = cardBackground(settings.background);
  const textColor = contrastText(dominantColor(settings.background));
  const selColor = selectionColor(settings.background);
  const lineHeight = LINE_HEIGHT_VALUES[settings.spacing.lineHeight];
  const paragraphGap = PARAGRAPH_GAP_VALUES[settings.spacing.paragraphGap];
  const margins = settings.safeMargins;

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
    <div
      className="card-deck-slide card-slide"
      style={{
        aspectRatio,
        background,
        color: textColor,
        ["--card-selection-bg" as string]: selColor,
      }}
    >
      <div
        className="card-slide-inner"
        style={{
          ["--card-meta-inset-x" as string]: "12px",
          ["--card-meta-inset-y" as string]: "4px",
          ["--card-meta-inset-top" as string]: "6px",
          ["--card-meta-inset-bottom" as string]: "6px",
        }}
      >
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

        <div
          className="card-zone-text"
          data-alignment={alignment}
          style={{
            fontSize: `${settings.fontSize}px`,
            fontFamily: bodyFont,
            lineHeight,
            ["--paragraph-gap" as string]: `${paragraphGap}px`,
            padding: `${margins.top}px ${margins.right}px ${margins.bottom}px ${margins.left}px`,
          }}
          dangerouslySetInnerHTML={{ __html: cleanedHtml }}
        />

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

// ---------------------------------------------------------------------------
// CardDeck
// ---------------------------------------------------------------------------

interface CardDeckProps {
  slides: SlideData[];
  startIndex?: number;
  onExit: () => void;
  documentSettings: CardSettings;
}

export function CardDeck({
  slides,
  startIndex = 0,
  onExit,
  documentSettings,
}: CardDeckProps) {
  const { t } = useTranslation();

  const clampedStart = Math.max(0, Math.min(startIndex, slides.length - 1));
  const [current, setCurrent] = useState(clampedStart);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [notesOpen, setNotesOpen] = useState(false);
  const [timerVisible, setTimerVisible] = useState(true);
  const [blackScreen, setBlackScreen] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const rootRef = useRef<HTMLDivElement>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Pre-extract notes and cleaned html for every slide once.
  const slideMeta = useMemo(
    () =>
      slides.map((s) => {
        const { cleanedHtml, notes } = extractNotes(s.content);
        return { id: s.id, cleanedHtml, notes };
      }),
    [slides],
  );

  const go = useCallback(
    (delta: number) => {
      setCurrent((c) => {
        const next = c + delta;
        if (next < 0) return 0;
        if (next >= slides.length) return slides.length - 1;
        return next;
      });
    },
    [slides.length],
  );

  const goTo = useCallback(
    (idx: number) => {
      setCurrent(Math.max(0, Math.min(idx, slides.length - 1)));
    },
    [slides.length],
  );

  // Timer
  useEffect(() => {
    const interval = setInterval(() => {
      setElapsed((n) => n + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Autofocus the portal root for keyboard events
  useEffect(() => {
    rootRef.current?.focus();
  }, []);

  // Chrome auto-hide — reveal chrome and schedule auto-hide after 3s of inactivity
  const revealChrome = useCallback(() => {
    setChromeVisible(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      setChromeVisible(false);
    }, 3000);
  }, []);

  // Arm the initial auto-hide timer without calling setState inside the effect body
  useEffect(() => {
    hideTimerRef.current = setTimeout(() => {
      setChromeVisible(false);
    }, 3000);
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, []);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      switch (e.key) {
        case "ArrowRight":
        case " ":
        case "PageDown":
          e.preventDefault();
          go(1);
          return;
        case "ArrowLeft":
        case "Backspace":
        case "PageUp":
          e.preventDefault();
          go(-1);
          return;
        case "Home":
          e.preventDefault();
          goTo(0);
          return;
        case "End":
          e.preventDefault();
          goTo(slides.length - 1);
          return;
        case "Escape":
          e.preventDefault();
          onExit();
          return;
        case "b":
        case "B":
          e.preventDefault();
          setBlackScreen((v) => !v);
          return;
        case "t":
        case "T":
          e.preventDefault();
          setTimerVisible((v) => !v);
          return;
        case "n":
        case "N":
          e.preventDefault();
          setNotesOpen((v) => !v);
          return;
      }
    },
    [go, goTo, onExit, slides.length],
  );

  const currentMeta = slideMeta[current];
  const currentSlide = slides[current];

  if (!currentSlide || !currentMeta) {
    return null;
  }

  const overlay = (
    <div
      ref={rootRef}
      tabIndex={0}
      className="card-deck-root"
      onKeyDown={handleKeyDown}
      onMouseMove={revealChrome}
    >
      {/* Stage */}
      <div className="card-deck-stage">
        <div className="card-deck-slide-container">
          <PresenterSlide
            slide={currentSlide}
            settings={documentSettings}
            index={current}
            totalSlides={slides.length}
            cleanedHtml={currentMeta.cleanedHtml}
          />
        </div>
      </div>

      {/* Speaker notes panel */}
      <aside
        className={`card-deck-notes ${notesOpen ? "is-open" : ""}`}
        aria-hidden={!notesOpen}
      >
        <div className="card-deck-notes-header">
          <StickyNote size={14} />
          <span>{t("cardMode.presenter.notes", "Speaker notes")}</span>
        </div>
        <div className="card-deck-notes-body">
          {currentMeta.notes ? (
            <p>{currentMeta.notes}</p>
          ) : (
            <p className="card-deck-notes-empty">
              {t("cardMode.presenter.noNotes", "No speaker notes")}
            </p>
          )}
        </div>
      </aside>

      {/* Black-screen overlay */}
      {blackScreen && (
        <div className="card-deck-blackscreen">
          <span>{t("cardMode.presenter.blackScreen", "Press B to resume")}</span>
        </div>
      )}

      {/* Bottom chrome bar */}
      <div
        className={`card-deck-chrome ${chromeVisible ? "is-visible" : ""}`}
        onMouseMove={(e) => e.stopPropagation()}
      >
        <div className="card-deck-chrome-left">
          <span className="card-deck-counter">
            {current + 1} / {slides.length}
          </span>
        </div>
        <div className="card-deck-chrome-center">
          {timerVisible && (
            <span className="card-deck-timer" aria-label="timer">
              {formatElapsed(elapsed)}
            </span>
          )}
        </div>
        <div className="card-deck-chrome-right">
          <button
            type="button"
            className="card-deck-btn"
            onClick={() => go(-1)}
            aria-label="previous"
            disabled={current === 0}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            className="card-deck-btn"
            onClick={() => go(1)}
            aria-label="next"
            disabled={current === slides.length - 1}
          >
            <ChevronRight size={16} />
          </button>
          <button
            type="button"
            className="card-deck-btn"
            onClick={() => setTimerVisible((v) => !v)}
            title={t("cardMode.presenter.toggleTimer", "Toggle timer (T)")}
          >
            <Timer size={16} />
          </button>
          <button
            type="button"
            className={`card-deck-btn ${notesOpen ? "is-active" : ""}`}
            onClick={() => setNotesOpen((v) => !v)}
            title={t("cardMode.presenter.toggleNotes", "Toggle speaker notes (N)")}
          >
            <StickyNote size={16} />
          </button>
          <button
            type="button"
            className="card-deck-btn card-deck-btn-exit"
            onClick={onExit}
            title={t("cardMode.presenter.exit", "Exit (Esc)")}
          >
            <X size={16} />
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(overlay, document.body);
}
