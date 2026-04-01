import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { Editor } from "@tiptap/react";
import { motion, AnimatePresence } from "framer-motion";
import { useAppStore } from "@/stores/app-store";
import { useSessionStats } from "@/hooks/useSessionStats";
import { getTodayRecord } from "@/lib/writing-stats";
import {
  Target, X, Eye, Maximize, Pen, Check, Loader2, Timer,
  LayoutTemplate, AlignCenter,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { usePomodoro } from "@/hooks/usePomodoro";

interface StatusBarProps {
  editor: Editor;
}

function formatMmSs(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${mm.toString().padStart(2, "0")}:${ss.toString().padStart(2, "0")}`;
}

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
  const activeTabId = useAppStore((s) => s.activeTabId);
  const isCardMode = useAppStore((s) => s.tabs.find(tab => tab.id === activeTabId)?.isCardMode ?? false);
  const {
    phase: pomodoroPhase,
    timeLeftSec: pomodoroTimeLeftSec,
    toggle: togglePomodoro,
    workSessionsInCycle,
  } = usePomodoro();
  const pomodoroSessionsUntilLongBreak = useAppStore((s) => s.settings.pomodoroSessionsUntilLongBreak);
  const [showGoalInput, setShowGoalInput] = useState(false);
  const [goalInput, setGoalInput] = useState("");
  const { getStats } = useSessionStats();
  const [sessionDisplay, setSessionDisplay] = useState({ wordsWritten: 0, activeMinutes: 0 });
  const prevSessionRef = useRef(sessionDisplay);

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

  // Selection stats
  const { from, to, empty } = editor.state.selection;
  const selectedText = empty ? "" : editor.state.doc.textBetween(from, to, " ");
  const selectedWords = empty ? 0 : selectedText.trim().split(/\s+/).filter(Boolean).length;
  const selectedChars = empty ? 0 : to - from;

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

  const handleToggleCardMode = () => useAppStore.getState().toggleCardMode(editor);

  // Current writing mode for the segmented toggle
  const writingMode = distractionFree ? "distraction" : focusMode ? "focus" : "normal";
  const setWritingMode = useAppStore((s) => s.setWritingMode);

  return (
    <motion.div
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2, type: "spring", stiffness: 300, damping: 30 }}
      className="statusbar-container flex items-center justify-between px-4 py-1.5 border-t border-border text-[11px] text-muted-foreground/60 select-none shrink-0"
    >
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1">
          <span>{words.toLocaleString()} {t("common.words")}</span>
          {!empty && selectedWords > 0 && (
            <span className="text-primary font-medium">({selectedWords})</span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <span>{chars.toLocaleString()} {t("common.chars")}</span>
          {!empty && (
            <span className="text-primary font-medium">({selectedChars})</span>
          )}
        </div>
        <span>{readingTime} {t("status.minRead")}</span>

        {/* Session stats */}
        {sessionDisplay.wordsWritten > 0 && (
          <>
            <span className="text-muted-foreground/20">|</span>
            <span className="flex items-center gap-1" title={t("status.sessionWords")}>
              <Pen size={9} />
              +{sessionDisplay.wordsWritten}
            </span>
            {sessionDisplay.activeMinutes > 0 && (
              <span>{sessionDisplay.activeMinutes}{t("status.mActive")}</span>
            )}
          </>
        )}

        {/* Pomodoro */}
        <span className="text-muted-foreground/20">|</span>
        <button
          onClick={togglePomodoro}
          className={cn(
            "flex items-center gap-1.5 px-1.5 py-0.5 rounded transition-colors group",
            pomodoroPhase === "work" && "text-orange-500 bg-orange-500/5 hover:bg-orange-500/10",
            (pomodoroPhase === "break" || pomodoroPhase === "longBreak") && "text-teal-500 bg-teal-500/5 hover:bg-teal-500/10",
            pomodoroPhase === "idle" && "text-muted-foreground/40 hover:text-muted-foreground hover:bg-foreground/5"
          )}
          title={pomodoroPhase === "idle" ? t("status.pomodoroStart") : t("status.pomodoroStop")}
        >
          <Timer size={10} className={cn(pomodoroPhase !== "idle" && "animate-pulse")} />
          <div className="flex items-center gap-1.5 tabular-nums">
            <span className="font-medium">
              {pomodoroPhase === "idle" ? t("status.pomodoro") : formatMmSs(pomodoroTimeLeftSec)}
            </span>
            {pomodoroPhase !== "idle" && (
              <span className="opacity-40 text-[9px] font-normal border-l border-current pl-1.5">
                {workSessionsInCycle + (pomodoroPhase === "work" ? 1 : 0)}/{pomodoroSessionsUntilLongBreak}
              </span>
            )}
          </div>
        </button>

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
              <span className="text-muted-foreground/40">|</span>
              <div className="flex items-center gap-1.5">
                <div className="w-16 h-1.5 rounded-full bg-foreground/5 overflow-hidden">
                  <motion.div
                    className={`h-full rounded-full ${
                      goalReached
                        ? "bg-green-500"
                        : "bg-primary"
                    }`}
                    initial={{ width: 0 }}
                    animate={{ width: `${progressPercent}%` }}
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                  />
                </div>
                <span className={goalReached ? "text-green-500" : ""}>
                  {progressPercent}%
                </span>
                <span className="text-muted-foreground/40">
                  ({wordsToday.toLocaleString()}/{dailyWordGoal.toLocaleString()})
                </span>
                <button
                  onClick={() => setDailyWordGoal(0)}
                  className="p-0.5 rounded hover:bg-foreground/10 text-muted-foreground/40 hover:text-muted-foreground"
                  title={t("status.clearGoal")}
                >
                  <X size={10} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="flex items-center gap-2">
        {/* Writing mode: segmented toggle Normal / Focus / Distraction-free */}
        <div className="flex items-center gap-0 rounded bg-foreground/5 p-0.5">
          <button
            onClick={() => setWritingMode("normal")}
            className={cn(
              "px-1.5 py-0.5 rounded text-[10px] transition-colors",
              writingMode === "normal"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground/50 hover:text-muted-foreground"
            )}
            title={t("status.normalMode", "Normal")}
          >
            {t("status.normal", "Normal")}
          </button>
          <button
            onClick={() => setWritingMode("focus")}
            className={cn(
              "p-0.5 rounded transition-colors",
              writingMode === "focus"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground/50 hover:text-muted-foreground"
            )}
            title={t("status.focus")}
          >
            <Eye size={11} />
          </button>
          <button
            onClick={() => setWritingMode("distraction")}
            className={cn(
              "p-0.5 rounded transition-colors",
              writingMode === "distraction"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground/50 hover:text-muted-foreground"
            )}
            title={t("status.distractionFree")}
          >
            <Maximize size={11} />
          </button>
        </div>

        {/* Typewriter mode: independent toggle */}
        <button
          onClick={() => useAppStore.getState().toggleTypewriterMode()}
          className={cn(
            "p-0.5 rounded transition-colors",
            typewriterMode
              ? "text-primary"
              : "text-muted-foreground/40 hover:text-muted-foreground"
          )}
          title={t("status.typewriter")}
        >
          <AlignCenter size={12} />
        </button>

        {/* Card Mode toggle */}
        {!isCardMode && (
          <>
            <span className="text-muted-foreground/20">|</span>
            <button
              onClick={handleToggleCardMode}
              className="flex items-center gap-1 px-1 py-0.5 rounded text-muted-foreground/40 hover:text-muted-foreground transition-colors"
              title={t("cardMode.enter", "Card Mode")}
            >
              <LayoutTemplate size={11} />
              <span className="text-[10px]">{t("cardMode.cardMode", "Card")}</span>
            </button>
          </>
        )}

        <span className="text-muted-foreground/20">|</span>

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
                className="w-16 h-4 px-1 text-[10px] rounded border border-border bg-secondary text-foreground outline-hidden focus:border-primary"
                autoFocus
              />
              <button
                onClick={handleSetGoal}
                className="text-[10px] text-primary hover:text-primary/80"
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
              className="flex items-center gap-1 text-muted-foreground/40 hover:text-muted-foreground transition-colors"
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
              className="flex items-center gap-1 text-muted-foreground/50"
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
              className="text-muted-foreground/40"
            >
              {t("editor.unsaved")}
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
