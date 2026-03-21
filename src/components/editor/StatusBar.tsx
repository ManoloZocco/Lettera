import { useState, useEffect, useRef, useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { Editor } from "@tiptap/react";
import { motion, AnimatePresence } from "framer-motion";
import { useAppStore } from "@/stores/app-store";
import { useSessionStats } from "@/hooks/useSessionStats";
import { getTodayRecord } from "@/lib/writing-stats";
import { Target, X, AlignCenter, Eye, Maximize, Pen, Check, Loader2 } from "lucide-react";

interface StatusBarProps {
  editor: Editor;
}

const WRITING_MODE_TOGGLES_DEF = [
  { key: "typewriter", icon: AlignCenter, titleKey: "status.typewriter", stateKey: "typewriterMode", toggleKey: "toggleTypewriterMode" },
  { key: "focus", icon: Eye, titleKey: "status.focus", stateKey: "focusMode", toggleKey: "toggleFocusMode" },
  { key: "distraction", icon: Maximize, titleKey: "status.distractionFree", stateKey: "distractionFree", toggleKey: "toggleDistractionFree" },
] as const;

export function StatusBar({ editor }: StatusBarProps) {
  const { t } = useTranslation();
  const isUnsaved = useAppStore((s) => s.isUnsaved);
  const saveState = useAppStore((s) => s.saveState);
  const dailyWordGoal = useAppStore((s) => s.settings.dailyWordGoal);
  const setDailyWordGoal = useAppStore((s) => s.setDailyWordGoal);
  const writingStats = useAppStore((s) => s.writingStats);
  const typewriterMode = useAppStore((s) => s.typewriterMode);
  const focusMode = useAppStore((s) => s.focusMode);
  const distractionFree = useAppStore((s) => s.distractionFree);
  const [showGoalInput, setShowGoalInput] = useState(false);
  const [goalInput, setGoalInput] = useState("");
  const { getStats } = useSessionStats();
  const [sessionDisplay, setSessionDisplay] = useState({ wordsWritten: 0, activeMinutes: 0 });
  const prevSessionRef = useRef(sessionDisplay);

  const WRITING_MODE_TOGGLES = useMemo(() =>
    WRITING_MODE_TOGGLES_DEF.map((toggle) => ({
      ...toggle,
      title: t(toggle.titleKey),
    })),
  [t]);

  const modeStates: Record<string, boolean> = {
    typewriterMode,
    focusMode,
    distractionFree,
  };

  // Update session stats every 10 seconds, with change-detection guard
  useEffect(() => {
    const interval = setInterval(() => {
      const next = getStats();
      const prev = prevSessionRef.current;
      if (next.wordsWritten !== prev.wordsWritten || next.activeMinutes !== prev.activeMinutes) {
        prevSessionRef.current = next;
        setSessionDisplay(next);
      }
    }, 10_000);
    setSessionDisplay(getStats());
    return () => clearInterval(interval);
  }, [getStats]);

  const chars = editor.storage.characterCount.characters();
  const words = editor.storage.characterCount.words();
  const readingTime = Math.max(1, Math.ceil(words / 200));

  // Daily goal progress: words already flushed to store + unflushed session words
  const todayRecord = getTodayRecord(writingStats);
  const wordsToday = (todayRecord?.wordsWritten ?? 0) + sessionDisplay.wordsWritten;
  const hasGoal = dailyWordGoal > 0;
  const progress = hasGoal ? Math.min(1, wordsToday / dailyWordGoal) : 0;
  const progressPercent = Math.round(progress * 100);
  const goalReached = hasGoal && wordsToday >= dailyWordGoal;

  const handleSetGoal = () => {
    const val = parseInt(goalInput, 10);
    if (val > 0) {
      setDailyWordGoal(val);
    }
    setShowGoalInput(false);
    setGoalInput("");
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2, type: "spring", stiffness: 300, damping: 30 }}
      className="statusbar-container flex items-center justify-between px-4 py-1.5 border-t border-border text-[11px] text-foreground-secondary/60 select-none shrink-0"
    >
      <div className="flex items-center gap-3">
        <span>{words.toLocaleString()} {t("common.words")}</span>
        <span>{chars.toLocaleString()} {t("common.chars")}</span>
        <span>{readingTime} {t("status.minRead")}</span>

        {/* Session stats */}
        {sessionDisplay.wordsWritten > 0 && (
          <>
            <span className="text-foreground-secondary/20">|</span>
            <span className="flex items-center gap-1" title={t("status.sessionWords")}>
              <Pen size={9} />
              +{sessionDisplay.wordsWritten}
            </span>
            {sessionDisplay.activeMinutes > 0 && (
              <span>{sessionDisplay.activeMinutes}{t("status.mActive")}</span>
            )}
          </>
        )}

        {/* Daily word goal progress */}
        <AnimatePresence mode="wait">
          {hasGoal && (
            <motion.div
              key="goal-progress"
              initial={{ opacity: 0, width: 0 }}
              animate={{ opacity: 1, width: "auto" }}
              exit={{ opacity: 0, width: 0 }}
              className="flex items-center gap-1.5 overflow-hidden"
            >
              <span className="text-foreground-secondary/40">|</span>
              <div className="flex items-center gap-1.5">
                <div className="w-16 h-1.5 rounded-full bg-foreground/5 overflow-hidden">
                  <motion.div
                    className={`h-full rounded-full ${
                      goalReached
                        ? "bg-green-500"
                        : "bg-accent"
                    }`}
                    initial={{ width: 0 }}
                    animate={{ width: `${progressPercent}%` }}
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                  />
                </div>
                <span className={goalReached ? "text-green-500" : ""}>
                  {progressPercent}%
                </span>
                <span className="text-foreground-secondary/40">
                  ({wordsToday.toLocaleString()}/{dailyWordGoal.toLocaleString()})
                </span>
                <button
                  onClick={() => setDailyWordGoal(0)}
                  className="p-0.5 rounded hover:bg-foreground/10 text-foreground-secondary/40 hover:text-foreground-secondary"
                  title={t("status.clearGoal")}
                >
                  <X size={10} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="flex items-center gap-3">
        {/* Writing mode toggles */}
        <div className="flex items-center gap-1">
          {WRITING_MODE_TOGGLES.map(({ key, icon: Icon, title, stateKey, toggleKey }) => (
            <button
              key={key}
              onClick={() => (useAppStore.getState()[toggleKey] as () => void)()}
              className={`p-0.5 rounded transition-colors ${
                modeStates[stateKey]
                  ? "text-accent"
                  : "text-foreground-secondary/40 hover:text-foreground-secondary"
              }`}
              title={title}
            >
              <Icon size={12} />
            </button>
          ))}
        </div>

        <span className="text-foreground-secondary/20">|</span>

        {/* Goal setter */}
        <AnimatePresence mode="wait">
          {showGoalInput ? (
            <motion.div
              key="goal-input"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex items-center gap-1"
            >
              <input
                type="number"
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSetGoal();
                  if (e.key === "Escape") {
                    setShowGoalInput(false);
                    setGoalInput("");
                  }
                }}
                placeholder={t("status.goalPlaceholder")}
                className="w-16 h-4 px-1 text-[10px] rounded border border-border bg-background-secondary text-foreground outline-none focus:border-accent"
                autoFocus
              />
              <button
                onClick={handleSetGoal}
                className="text-[10px] text-accent hover:text-accent/80"
              >
                {t("common.set")}
              </button>
            </motion.div>
          ) : (
            <motion.button
              key="goal-button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowGoalInput(true)}
              className="flex items-center gap-1 text-foreground-secondary/40 hover:text-foreground-secondary transition-colors"
              title={t("status.setGoal")}
            >
              <Target size={10} />
              <span>{t("status.goal")}</span>
            </motion.button>
          )}
        </AnimatePresence>

        {/* Save state indicator */}
        <AnimatePresence mode="wait">
          {saveState === "saving" && (
            <motion.span
              key="saving"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-1 text-foreground-secondary/50"
            >
              <Loader2 size={10} className="animate-spin" />
              {t("editor.saving")}
            </motion.span>
          )}
          {saveState === "saved" && (
            <motion.span
              key="saved"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-1 text-green-500/70"
            >
              <Check size={10} />
              {t("editor.saved")}
            </motion.span>
          )}
          {saveState === "idle" && isUnsaved && (
            <motion.span
              key="unsaved"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-foreground-secondary/40"
            >
              {t("editor.unsaved")}
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
