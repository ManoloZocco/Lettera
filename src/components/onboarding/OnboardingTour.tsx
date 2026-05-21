import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Trans, useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import {
  CARD_WIDTH,
  centerPosition,
  defaultCardWidth,
  positionForRect,
  runStepAction,
  type CardPos,
  type StepAction,
} from "./onboarding-utils";
import "./onboarding.css";

/** A single step in the first-run tour. `selector` is best-effort: if the
 * query fails, the card falls back to center-of-screen. */
interface Step {
  id: string;
  titleKey: string;
  bodyKey: string;
  ctaKey?: string;
  action?: StepAction;
  /** CSS selectors, tried in order — first match wins. */
  selectors?: string[];
}

const STEPS: readonly Step[] = [
  { id: "welcome", titleKey: "onboarding.welcome.title", bodyKey: "onboarding.welcome.body" },
  {
    id: "palette",
    titleKey: "onboarding.palette.title",
    bodyKey: "onboarding.palette.body",
    ctaKey: "onboarding.palette.try",
    action: "open-command-palette",
    selectors: [`[data-onboard="palette"]`, `.titlebar-container`],
  },
  {
    id: "modes",
    titleKey: "onboarding.modes.title",
    bodyKey: "onboarding.modes.body",
    selectors: [`[data-onboard="writing-modes"]`, `.statusbar-container`],
  },
  {
    id: "cardMode",
    titleKey: "onboarding.cardMode.title",
    bodyKey: "onboarding.cardMode.body",
    selectors: [
      `[data-onboard="card-mode"]`,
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
      `[data-onboard="settings"]`,
      `.titlebar-container button[aria-label*="settings" i]`,
      `.titlebar-container button:has(svg.lucide-settings)`,
      `.titlebar-container`,
    ],
  },
] as const;

export function OnboardingTour() {
  const { t } = useTranslation();
  const onboardingSeen = useAppStore((s) => s.settings.onboardingSeen);
  const setOnboardingSeen = useAppStore((s) => s.setOnboardingSeen);

  const [index, setIndex] = useState(0);
  const [pos, setPos] = useState<CardPos>(() =>
    typeof window === "undefined"
      ? { top: 0, left: 0, placement: "center" }
      : centerPosition(defaultCardWidth(), 220),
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
    const cardWidth = cardEl?.offsetWidth ?? defaultCardWidth();
    const cardHeight = cardEl?.offsetHeight ?? 220;

    if (!target) {
      setPos(centerPosition(cardWidth, cardHeight));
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
    setPos(positionForRect(rect, cardWidth, cardHeight));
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
      if (useAppStore.getState().commandPaletteVisible) return;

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
        <motion.span
          key={s.id}
          className={`onboarding-card__dot${i === index ? " onboarding-card__dot--active" : ""}`}
          animate={{
            width: i === index ? 14 : 5,
            opacity: i === index ? 1 : 0.45,
          }}
          transition={{ type: "spring", stiffness: 500, damping: 35 }}
          style={{ display: "block" }}
        />
      )),
    [index],
  );

  if (onboardingSeen) return null;
  if (typeof document === "undefined") return null;

  const cardStyle: React.CSSProperties = {
    top: `${pos.top}px`,
    left: `${pos.left}px`,
    width: `min(${CARD_WIDTH}px, 90vw)`,
  };

  const progressPct = ((index + 1) / total) * 100;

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
        initial={{ opacity: 0, scale: 0.95, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 6 }}
        transition={{ type: "spring", stiffness: 400, damping: 32 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`onboarding-title-${step.id}`}
        aria-describedby={`onboarding-body-${step.id}`}
      >
        {/* Progress bar */}
        <div className="onboarding-card__progress" aria-hidden="true">
          <motion.div
            className="onboarding-card__progress-fill"
            initial={{ width: `${((index) / total) * 100}%` }}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
          />
        </div>

        {/* Header: title + step badge */}
        <div className="onboarding-card__header">
          <h2 id={`onboarding-title-${step.id}`} className="onboarding-card__title">
            {t(step.titleKey)}
          </h2>
          <span className="onboarding-card__step-badge" aria-label={t("onboarding.progress", "Step {{current}} of {{total}}", { current: index + 1, total })}>
            {index + 1} / {total}
          </span>
        </div>

        <p id={`onboarding-body-${step.id}`} className="onboarding-card__body">
          <Trans i18nKey={step.bodyKey} components={{ strong: <strong /> }} />
        </p>

        <div className="onboarding-card__footer">
          <div className="onboarding-card__dots" aria-hidden="true">
            {dots}
          </div>

          <div className="onboarding-card__actions">
            {step.ctaKey && step.action && (
              <button
                type="button"
                className="onboarding-card__btn"
                onClick={() => runStepAction(step.action!)}
              >
                {t(step.ctaKey)}
              </button>
            )}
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
