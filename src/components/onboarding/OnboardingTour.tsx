import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import "./onboarding.css";

/** A single step in the first-run tour. `selector` is best-effort: if the
 * query fails, the card falls back to center-of-screen. */
interface Step {
  id: string;
  titleKey: string;
  bodyKey: string;
  /** CSS selectors, tried in order — first match wins. */
  selectors?: string[];
}

const STEPS: readonly Step[] = [
  { id: "welcome", titleKey: "onboarding.welcome.title", bodyKey: "onboarding.welcome.body" },
  {
    id: "palette",
    titleKey: "onboarding.palette.title",
    bodyKey: "onboarding.palette.body",
    selectors: [`[data-shortcut="palette"]`, `.titlebar-container`],
  },
  {
    id: "modes",
    titleKey: "onboarding.modes.title",
    bodyKey: "onboarding.modes.body",
    selectors: [`.statusbar-container`],
  },
  {
    id: "cardMode",
    titleKey: "onboarding.cardMode.title",
    bodyKey: "onboarding.cardMode.body",
    selectors: [
      `.statusbar-container [data-card-mode]`,
      `.sidebar-container [data-tab="card-mode"]`,
      `.statusbar-container`,
    ],
  },
  {
    id: "settings",
    titleKey: "onboarding.settings.title",
    bodyKey: "onboarding.settings.body",
    // Locale-agnostic fallback: Lucide renders the Settings icon as
    // `<svg class="lucide-settings">`, so we can find the button by looking
    // for that SVG. Helps non-English UIs where the aria-label differs.
    selectors: [
      `.titlebar-container button[aria-label*="settings" i]`,
      `.titlebar-container button:has(svg.lucide-settings)`,
      `.titlebar-container`,
    ],
  },
] as const;

const CARD_WIDTH = 420;
const CARD_GAP = 14;

interface CardPos {
  top: number;
  left: number;
  /** `true` when we couldn't find an anchor and fell back to center. */
  centered: boolean;
}

/** Compute a sensible position for the tooltip card relative to an anchor
 * rect. Prefers placing the card below the element; falls back to above,
 * then left/right. Always clamps inside the viewport. */
function positionForRect(rect: DOMRect, cardWidth: number, cardHeight: number): CardPos {
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const fitsBelow = rect.bottom + CARD_GAP + cardHeight <= vh - 12;
  const fitsAbove = rect.top - CARD_GAP - cardHeight >= 12;

  let top: number;
  if (fitsBelow) {
    top = rect.bottom + CARD_GAP;
  } else if (fitsAbove) {
    top = rect.top - CARD_GAP - cardHeight;
  } else {
    top = Math.max(12, Math.min(vh - cardHeight - 12, rect.top));
  }

  let left = rect.left + rect.width / 2 - cardWidth / 2;
  left = Math.max(12, Math.min(vw - cardWidth - 12, left));

  return { top, left, centered: false };
}

function centerPosition(cardWidth: number, cardHeight: number): CardPos {
  return {
    top: Math.max(12, window.innerHeight / 2 - cardHeight / 2),
    left: Math.max(12, window.innerWidth / 2 - cardWidth / 2),
    centered: true,
  };
}

export function OnboardingTour() {
  const { t } = useTranslation();
  const onboardingSeen = useAppStore((s) => s.settings.onboardingSeen);
  const setOnboardingSeen = useAppStore((s) => s.setOnboardingSeen);

  const [index, setIndex] = useState(0);
  const [pos, setPos] = useState<CardPos>(() =>
    typeof window === "undefined"
      ? { top: 0, left: 0, centered: true }
      : centerPosition(CARD_WIDTH, 220),
  );
  const cardRef = useRef<HTMLDivElement | null>(null);
  const highlightedRef = useRef<Element | null>(null);

  const step = STEPS[index] ?? STEPS[0]!;
  const total = STEPS.length;
  const isLast = index === total - 1;

  const finish = useCallback(() => {
    setOnboardingSeen(true);
  }, [setOnboardingSeen]);

  const next = useCallback(() => {
    setIndex((i) => Math.min(total - 1, i + 1));
  }, [total]);

  const prev = useCallback(() => {
    setIndex((i) => Math.max(0, i - 1));
  }, []);

  const advanceOrFinish = useCallback(() => {
    if (isLast) {
      finish();
    } else {
      next();
    }
  }, [isLast, finish, next]);

  /** Resolve target for the current step, apply the highlight class, and
   * compute the card's pixel position. Runs synchronously (via useLayoutEffect)
   * so we position before paint to avoid flicker on step change. */
  const updateAnchor = useCallback(() => {
    // Clean up previous highlight first — guards against stale classes when
    // the user advances quickly or the DOM changes mid-step.
    if (highlightedRef.current) {
      highlightedRef.current.classList.remove("onboarding-highlight");
      highlightedRef.current = null;
    }

    const selectors = step.selectors ?? [];
    let target: Element | null = null;
    for (const sel of selectors) {
      const found = document.querySelector(sel);
      if (found) {
        target = found;
        break;
      }
    }

    const cardEl = cardRef.current;
    const cardHeight = cardEl?.offsetHeight ?? 220;

    if (!target) {
      setPos(centerPosition(CARD_WIDTH, cardHeight));
      return;
    }

    target.classList.add("onboarding-highlight");
    highlightedRef.current = target;
    // scrollIntoView uses the "smooth" behavior opt-in — many targets are
    // already visible (titlebar/statusbar). For out-of-viewport ones we just
    // bring them into view without interrupting the step card.
    try {
      target.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
    } catch {
      /* Older browsers: scrollIntoView with options is a no-op; fine. */
    }
    const rect = target.getBoundingClientRect();
    setPos(positionForRect(rect, CARD_WIDTH, cardHeight));
  }, [step]);

  useLayoutEffect(() => {
    if (onboardingSeen) return;
    // updateAnchor reads layout (getBoundingClientRect) and then calls
    // setPos — synchronous setState inside an effect is unavoidable for
    // position-after-measure patterns. The rule is overly strict for this
    // DOM-measurement case.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    updateAnchor();
  }, [onboardingSeen, updateAnchor]);

  // Reposition on viewport changes so the card tracks its anchor.
  useEffect(() => {
    if (onboardingSeen) return;
    const onResize = () => updateAnchor();
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
    };
  }, [onboardingSeen, updateAnchor]);

  // Clean up highlight on unmount / when tour ends.
  useEffect(() => {
    return () => {
      if (highlightedRef.current) {
        highlightedRef.current.classList.remove("onboarding-highlight");
        highlightedRef.current = null;
      }
    };
  }, []);

  // Keyboard navigation.
  useEffect(() => {
    if (onboardingSeen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        finish();
      } else if (e.key === "Enter") {
        e.preventDefault();
        advanceOrFinish();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        next();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        prev();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onboardingSeen, finish, advanceOrFinish, next, prev]);

  const dots = useMemo(
    () =>
      STEPS.map((s, i) => (
        <span
          key={s.id}
          className={`onboarding-card__dot${i === index ? " onboarding-card__dot--active" : ""}`}
          aria-hidden="true"
        />
      )),
    [index],
  );

  if (onboardingSeen) return null;
  if (typeof document === "undefined") return null;

  const cardStyle: React.CSSProperties = pos.centered
    ? { top: "50%", left: "50%", transform: "translate(-50%, -50%)", width: `min(${CARD_WIDTH}px, 90vw)` }
    : { top: `${pos.top}px`, left: `${pos.left}px`, width: `min(${CARD_WIDTH}px, 90vw)` };

  return createPortal(
    <AnimatePresence>
      <motion.div
        key="onboarding-backdrop"
        className="onboarding-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        onClick={finish}
        role="presentation"
      />
      <motion.div
        key={`onboarding-card-${step.id}`}
        ref={cardRef}
        className="onboarding-card"
        style={cardStyle}
        initial={{ opacity: 0, scale: 0.96, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 6 }}
        transition={{ type: "spring", stiffness: 380, damping: 30 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`onboarding-title-${step.id}`}
        aria-describedby={`onboarding-body-${step.id}`}
      >
        <h2 id={`onboarding-title-${step.id}`} className="onboarding-card__title">
          {t(step.titleKey)}
        </h2>
        <p id={`onboarding-body-${step.id}`} className="onboarding-card__body">
          {t(step.bodyKey)}
        </p>

        <div className="onboarding-card__footer">
          <div className="onboarding-card__dots" aria-label={t("onboarding.progress", "Step {{current}} of {{total}}", { current: index + 1, total })}>
            {dots}
          </div>

          <div className="onboarding-card__actions">
            <button
              type="button"
              className="onboarding-card__btn onboarding-card__btn--ghost"
              onClick={finish}
            >
              {isLast ? t("onboarding.done", "Done") : t("onboarding.skip", "Skip")}
            </button>
            {index > 0 && (
              <button type="button" className="onboarding-card__btn" onClick={prev}>
                {t("onboarding.previous", "Previous")}
              </button>
            )}
            <button
              type="button"
              className="onboarding-card__btn onboarding-card__btn--primary"
              onClick={advanceOrFinish}
              autoFocus
            >
              {index === 0
                ? t("onboarding.start", "Start tour")
                : isLast
                ? t("onboarding.finish", "Finish")
                : t("onboarding.next", "Next")}
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>,
    document.body,
  );
}
