import { useState, useEffect, useRef, useReducer } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import type { Editor } from "@tiptap/react";
import { motion, AnimatePresence } from "framer-motion";
import { useAppStore } from "@/stores/app-store";
import { AmbientPanelButton } from "@/components/ambient/AmbientPanelButton";
import { useSessionStats } from "@/hooks/useSessionStats";
import { markManualLanguageOverride } from "@/lib/language-detect";
import { usePlatform } from "@/hooks/usePlatform";
import { revealLabelKey } from "@/lib/platform";
import { revealPath } from "@/lib/tauri";
import { NEW_FILE } from "@/lib/path-utils";
import { getTodayRecord } from "@/lib/writing-stats";
import {
  Target, X, Eye, Maximize, Pen, Check, Loader2, Timer,
  LayoutTemplate, AlignCenter, Play, Pause, Square, MessageSquareQuote,
  Minus, Plus, SpellCheck, FolderOpen,
} from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { cn } from "@/lib/utils";
import { anchorAbove } from "@/lib/anchor";
import { usePomodoro } from "@/hooks/usePomodoro";
import type { SpellcheckLanguage } from "@/stores/app-store";
import { Button } from "@/components/ui/Button";

interface StatusBarProps {
  editor: Editor;
  paneIndex?: 0 | 1;
}

/** Matches the popover's old `w-56`. */
const POMODORO_POPOVER_WIDTH = 224;

function computeCursorPosition(editor: Editor): { line: number; col: number } {
  const { from } = editor.state.selection;
  const text = editor.state.doc.textBetween(0, from, "\n", "\n");
  const lines = text.split("\n");
  return {
    line: lines.length,
    col: (lines[lines.length - 1]?.length ?? 0) + 1,
  };
}

const SPELLCHECK_OPTIONS: { value: SpellcheckLanguage; labelKey: string; fallback: string }[] = [
  { value: "disabled", labelKey: "statusBar.spellcheck.disabled", fallback: "Disabled" },
  { value: "en", labelKey: "statusBar.spellcheck.en", fallback: "English" },
  { value: "it", labelKey: "statusBar.spellcheck.it", fallback: "Italian" },
  { value: "fr", labelKey: "statusBar.spellcheck.fr", fallback: "French" },
  { value: "es", labelKey: "statusBar.spellcheck.es", fallback: "Spanish" },
  { value: "de", labelKey: "statusBar.spellcheck.de", fallback: "German" },
  { value: "pt", labelKey: "statusBar.spellcheck.pt", fallback: "Portuguese" },
];

function formatMmSs(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${mm.toString().padStart(2, "0")}:${ss.toString().padStart(2, "0")}`;
}

export function StatusBar({ editor, paneIndex }: StatusBarProps) {
  const { t } = useTranslation();
  const platform = usePlatform();
  // Force re-render on every editor update so word/char counts and cursor
  // position stay in sync.
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    editor.on("update", rerender);
    editor.on("selectionUpdate", rerender);
    return () => {
      editor.off("update", rerender);
      editor.off("selectionUpdate", rerender);
    };
  }, [editor]);
  const { line, col } = computeCursorPosition(editor);
  const isUnsaved = useAppStore((s) => s.isUnsaved);
  const saveState = useAppStore((s) => s.saveState);
  const currentFile = useAppStore((s) => {
    const pi = paneIndex ?? s.activePaneIndex;
    const pane = s.panes[pi];
    return pane.tabs.find((t) => t.id === pane.activeTabId)?.path ?? s.currentFile;
  });
  const dailyWordGoal = useAppStore((s) => s.settings.dailyWordGoal);
  const setDailyWordGoal = useAppStore((s) => s.setDailyWordGoal);
  const writingStats = useAppStore((s) => s.writingStats);
  const typewriterMode = useAppStore((s) => s.typewriterMode);
  const focusMode = useAppStore((s) => s.focusMode);
  const dialogueFocus = useAppStore((s) => s.dialogueFocus);
  const distractionFree = useAppStore((s) => s.distractionFree);
  const isCardMode = useAppStore((s) => {
    const activePaneIndex = paneIndex ?? s.activePaneIndex;
    const pane = s.panes[activePaneIndex];
    return pane.tabs.find((tab) => tab.id === pane.activeTabId)?.isCardMode ?? false;
  });
  const spellcheckLanguage = useAppStore((s) => s.settings.spellcheckLanguage);
  const setSpellcheckLanguage = useAppStore((s) => s.setSpellcheckLanguage);
  const editorZoom = useAppStore((s) => s.settings.editorZoom);
  const setEditorZoom = useAppStore((s) => s.setEditorZoom);
  const resetEditorZoom = useAppStore((s) => s.resetEditorZoom);
  const requestGoToLine = useAppStore((s) => s.requestGoToLine);
  const {
    phase: pomodoroPhase,
    paused: pomodoroPaused,
    timeLeftSec: pomodoroTimeLeftSec,
    start: pomodoroStart,
    pause: pomodoroPause,
    stop: pomodoroStop,
    workSessionsInCycle,
  } = usePomodoro();
  const pomodoroSessionsUntilLongBreak = useAppStore((s) => s.settings.pomodoroSessionsUntilLongBreak);
  const setPomodoroWorkDuration = useAppStore((s) => s.setPomodoroWorkDuration);
  const setPomodoroShortBreakDuration = useAppStore((s) => s.setPomodoroShortBreakDuration);
  const setPomodoroLongBreakDuration = useAppStore((s) => s.setPomodoroLongBreakDuration);
  const setPomodoroSessionsUntilLongBreak = useAppStore((s) => s.setPomodoroSessionsUntilLongBreak);
  const pomodoroWorkDuration = useAppStore((s) => s.settings.pomodoroWorkDuration);
  const pomodoroShortBreakDuration = useAppStore((s) => s.settings.pomodoroShortBreakDuration);
  const pomodoroLongBreakDuration = useAppStore((s) => s.settings.pomodoroLongBreakDuration);
  const [pomodoroPopoverOpen, setPomodoroPopoverOpen] = useState(false);
  const pomodoroPopoverRef = useRef<HTMLDivElement>(null);
  const pomodoroButtonRef = useRef<HTMLButtonElement>(null);
  const [pomodoroPosition, setPomodoroPosition] = useState<{ bottom: number; left: number } | null>(null);
  // The popover is portalled out of the status bar, which scrolls and would
  // clip it, and placed above the button in fixed coordinates.
  const placePomodoroPopover = () => {
    const rect = pomodoroButtonRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPomodoroPosition(
      anchorAbove(rect, POMODORO_POPOVER_WIDTH, { width: window.innerWidth, height: window.innerHeight }, "left"),
    );
  };
  useEffect(() => {
    if (!pomodoroPopoverOpen) return;
    const onResize = () => {
      const rect = pomodoroButtonRef.current?.getBoundingClientRect();
      if (!rect) return;
      setPomodoroPosition(
        anchorAbove(rect, POMODORO_POPOVER_WIDTH, { width: window.innerWidth, height: window.innerHeight }, "left"),
      );
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [pomodoroPopoverOpen]);

  // Close pomodoro popover on outside click
  useEffect(() => {
    if (!pomodoroPopoverOpen) return;
    const handler = (e: MouseEvent) => {
      if (
        pomodoroPopoverRef.current?.contains(e.target as Node) ||
        pomodoroButtonRef.current?.contains(e.target as Node)
      ) return;
      setPomodoroPopoverOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [pomodoroPopoverOpen]);
  // Esc closes the popover and hands the focus back to its button.
  useEffect(() => {
    if (!pomodoroPopoverOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setPomodoroPopoverOpen(false);
        pomodoroButtonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [pomodoroPopoverOpen]);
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
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial sync from external session-stats source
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
  const writingMode = distractionFree ? "distraction" : dialogueFocus ? "dialogue" : focusMode ? "focus" : "normal";
  const setWritingMode = useAppStore((s) => s.setWritingMode);

  return (
    <motion.div
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2, type: "spring", stiffness: 300, damping: 30 }}
      role="group"
      aria-label={t("statusBar.label")}
      className="statusbar-container flex items-center justify-between px-4 py-1.5 text-caption text-muted-foreground select-none shrink-0 overflow-x-auto"
      style={{ backgroundColor: "rgba(0, 0, 0, 0.02)" }}
    >
      <div className="flex items-center gap-3 shrink-0">
        <div className="flex items-center gap-1">
          <span>{words.toLocaleString()} {t("common.words")}</span>
          {!empty && selectedWords > 0 && (
            <>
              <span aria-hidden="true" className="text-primary font-medium">({selectedWords})</span>
              <span className="sr-only">{t("statusBar.selectedWords", { count: selectedWords })}</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-1">
          <span>{chars.toLocaleString()} {t("common.chars")}</span>
          {!empty && (
            <>
              <span aria-hidden="true" className="text-primary font-medium">({selectedChars})</span>
              <span className="sr-only">{t("statusBar.selectedChars", { count: selectedChars })}</span>
            </>
          )}
        </div>
        <span>{readingTime} {t("status.minRead")}</span>

        {/* Cursor position */}
        <span aria-hidden="true" className="text-muted-foreground">|</span>
        <button
          onClick={() => requestGoToLine()}
          className="tabular-nums text-muted-foreground hover:text-foreground transition-colors"
          title={t("statusBar.cursorPosition", "Go to line")}
        >
          {t("statusBar.ln", "Ln")} {line} · {t("statusBar.col", "Col")} {col}
        </button>

        {/* Session stats */}
        {sessionDisplay.wordsWritten > 0 && (
          <>
            <span aria-hidden="true" className="text-muted-foreground">|</span>
            <span className="flex items-center gap-1" title={t("status.sessionWords")}>
              <Pen size={9} aria-hidden="true" />
              +{sessionDisplay.wordsWritten}
            </span>
            {sessionDisplay.activeMinutes > 0 && (
              <span>{sessionDisplay.activeMinutes}{t("status.mActive")}</span>
            )}
          </>
        )}

        {/* Ambient sounds */}
        <span aria-hidden="true" className="text-muted-foreground">|</span>
        <AmbientPanelButton />

        {/* Pomodoro */}
        <span aria-hidden="true" className="text-muted-foreground">|</span>
        <div className="relative">
          <button
            ref={pomodoroButtonRef}
            onClick={() => {
              if (!pomodoroPopoverOpen) placePomodoroPopover();
              setPomodoroPopoverOpen((v) => !v);
            }}
            aria-haspopup="dialog"
            aria-expanded={pomodoroPopoverOpen}
            className={cn(
              "flex items-center gap-1.5 px-1.5 py-0.5 rounded-sm transition-colors group",
              pomodoroPhase === "work" && !pomodoroPaused && "text-warning bg-warning/5 hover:bg-warning/10",
              pomodoroPhase === "work" && pomodoroPaused && "text-warning bg-warning/5 hover:bg-warning/10",
              (pomodoroPhase === "break" || pomodoroPhase === "longBreak") && "text-success bg-success/5 hover:bg-success/10",
              pomodoroPhase === "idle" && "text-muted-foreground hover:text-foreground hover:bg-foreground/5"
            )}
          >
            <Timer size={10} className={cn(pomodoroPhase !== "idle" && !pomodoroPaused && "animate-pulse")} aria-hidden="true" />
            <div className="flex items-center gap-1.5 tabular-nums">
              <span className="font-medium">
                {pomodoroPhase === "idle" ? t("status.pomodoro") : formatMmSs(pomodoroTimeLeftSec)}
              </span>
              {pomodoroPhase !== "idle" && (
                <span className="text-caption font-normal border-l border-current pl-1.5">
                  {workSessionsInCycle + (pomodoroPhase === "work" ? 1 : 0)}/{pomodoroSessionsUntilLongBreak}
                </span>
              )}
            </div>
          </button>

          {/* Pomodoro popover */}
          {createPortal(
          <AnimatePresence>
            {pomodoroPopoverOpen && pomodoroPosition && (
              <motion.div
                ref={pomodoroPopoverRef}
                role="dialog"
                aria-label={t("pomodoro.title")}
                initial={{ opacity: 0, y: 4, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.97 }}
                transition={{ duration: 0.12 }}
                style={{ bottom: pomodoroPosition.bottom, left: pomodoroPosition.left, width: POMODORO_POPOVER_WIDTH }}
                className="fixed z-(--z-popover) rounded-lg border border-border bg-background shadow-lg p-3 text-caption text-muted-foreground"
              >
                {/* Timer display */}
                <div className={cn(
                  "text-center text-2xl font-mono font-semibold mb-2 tabular-nums",
                  pomodoroPhase === "work" && "text-warning",
                  (pomodoroPhase === "break" || pomodoroPhase === "longBreak") && "text-success",
                  pomodoroPhase === "idle" && "text-muted-foreground",
                )}>
                  {pomodoroPhase === "idle"
                    ? formatMmSs(pomodoroWorkDuration * 60)
                    : formatMmSs(pomodoroTimeLeftSec)}
                </div>

                {/* Phase label */}
                <div role="status" className="text-center text-muted-foreground mb-3 text-caption">
                  {pomodoroPhase === "idle" && t("pomodoro.ready")}
                  {pomodoroPhase === "work" && !pomodoroPaused && t("pomodoro.session", { current: workSessionsInCycle + 1, total: pomodoroSessionsUntilLongBreak })}
                  {pomodoroPhase === "work" && pomodoroPaused && t("pomodoro.paused")}
                  {pomodoroPhase === "break" && t("pomodoro.shortBreak")}
                  {pomodoroPhase === "longBreak" && t("pomodoro.longBreak")}
                </div>

                {/* Controls */}
                <div className="flex items-center justify-center gap-2 mb-3">
                  {pomodoroPhase === "idle" ? (
                    <button
                      onClick={pomodoroStart}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-sm bg-warning text-warning-foreground hover:bg-warning/90 transition-colors text-caption font-medium"
                    >
                      <Play size={10} aria-hidden="true" />
                      {t("pomodoro.start")}
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={pomodoroPause}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-sm bg-foreground/8 hover:bg-foreground/15 transition-colors text-foreground"
                        aria-label={pomodoroPaused ? t("pomodoro.resume") : t("pomodoro.pause")}
                        title={pomodoroPaused ? t("pomodoro.resume") : t("pomodoro.pause")}
                      >
                        {pomodoroPaused ? <Play size={10} aria-hidden="true" /> : <Pause size={10} aria-hidden="true" />}
                      </button>
                      <button
                        onClick={pomodoroStop}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-sm bg-foreground/8 hover:bg-foreground/15 transition-colors text-foreground"
                        aria-label={t("pomodoro.stop")}
                        title={t("pomodoro.stop")}
                      >
                        <Square size={10} aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>

                {/* Settings */}
                <div className="border-t border-border pt-2 space-y-1.5">
                  <PomodoroSetting
                    label={t("pomodoro.workMinutes")}
                    value={pomodoroWorkDuration}
                    min={1} max={90}
                    onChange={setPomodoroWorkDuration}
                  />
                  <PomodoroSetting
                    label={t("pomodoro.shortBreakMinutes")}
                    value={pomodoroShortBreakDuration}
                    min={1} max={30}
                    onChange={setPomodoroShortBreakDuration}
                  />
                  <PomodoroSetting
                    label={t("pomodoro.longBreakMinutes")}
                    value={pomodoroLongBreakDuration}
                    min={1} max={60}
                    onChange={setPomodoroLongBreakDuration}
                  />
                  <PomodoroSetting
                    label={t("pomodoro.sessionsPerCycle")}
                    value={pomodoroSessionsUntilLongBreak}
                    min={1} max={10}
                    onChange={setPomodoroSessionsUntilLongBreak}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
          )}
        </div>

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
              <span aria-hidden="true" className="text-muted-foreground">|</span>
              <div className="flex items-center gap-1.5">
                <div
                  role="progressbar"
                  aria-label={t("stats.goalProgress")}
                  aria-valuemin={0}
                  aria-valuemax={dailyWordGoal}
                  aria-valuenow={Math.min(wordsToday, dailyWordGoal)}
                  className="w-16 h-1.5 rounded-full bg-foreground/10 overflow-hidden"
                >
                  <motion.div
                    className={`h-full rounded-full ${
                      goalReached
                        ? "bg-success"
                        : "bg-primary"
                    }`}
                    initial={{ width: 0 }}
                    animate={{ width: `${progressPercent}%` }}
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                  />
                </div>
                <span className={goalReached ? "text-success" : ""}>
                  {progressPercent}%
                </span>
                <span className="text-muted-foreground">
                  ({wordsToday.toLocaleString()}/{dailyWordGoal.toLocaleString()})
                </span>
                <Button variant="ghost" size="icon"
                  onClick={() => setDailyWordGoal(0)}
                  aria-label={t("status.clearGoal")}
                 
                  title={t("status.clearGoal")}
                >
                  <X size={12} aria-hidden="true" />
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {/* Writing mode: single selector — the 4 modes are mutually exclusive,
            so one labelled control replaces a row of cryptic icon toggles.
            Typewriter is orthogonal and lives in the same menu as a switch. */}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              data-onboard="writing-modes"
              className={cn(
                "flex items-center gap-1 px-1.5 py-0.5 rounded-sm transition-colors data-[state=open]:text-foreground",
                writingMode !== "normal" || typewriterMode
                  ? "text-primary bg-primary/5 hover:bg-primary/10"
                  : "text-muted-foreground hover:text-foreground hover:bg-foreground/5"
              )}
              title={t("status.writingMode", "Writing mode")}
            >
              {writingMode === "focus" && <Eye size={11} aria-hidden="true" />}
              {writingMode === "distraction" && <Maximize size={11} aria-hidden="true" />}
              {writingMode === "dialogue" && <MessageSquareQuote size={11} aria-hidden="true" />}
              {writingMode === "normal" && <Pen size={11} aria-hidden="true" />}
              <span className="text-caption">
                {writingMode === "focus" && t("status.mode.short.focus", "Focus")}
                {writingMode === "distraction" && t("status.mode.short.distraction", "Distraction-free")}
                {writingMode === "dialogue" && t("status.mode.short.dialogue", "Dialogue")}
                {writingMode === "normal" && t("status.mode.short.normal", "Normal")}
              </span>
              {typewriterMode && <AlignCenter size={9} aria-hidden="true" />}
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              side="top"
              sideOffset={6}
              className="z-(--z-popover) min-w-[190px] rounded-lg border border-border bg-popover py-1 shadow-lg"
            >
              <DropdownMenu.RadioGroup
                value={writingMode}
                onValueChange={(value) => setWritingMode(value as typeof writingMode)}
              >
                {(
                  [
                    { mode: "normal", icon: <Pen size={12} aria-hidden="true" />, label: t("status.normal", "Normal") },
                    { mode: "focus", icon: <Eye size={12} aria-hidden="true" />, label: t("status.focus") },
                    { mode: "dialogue", icon: <MessageSquareQuote size={12} aria-hidden="true" />, label: t("status.dialogueFocus") },
                    { mode: "distraction", icon: <Maximize size={12} aria-hidden="true" />, label: t("status.distractionFree") },
                  ] as const
                ).map((opt) => (
                  <DropdownMenu.RadioItem
                    key={opt.mode}
                    value={opt.mode}
                    className={cn(
                      "flex items-center gap-2 px-3 py-1.5 text-xs text-muted-foreground data-[highlighted]:bg-foreground/5 data-[highlighted]:text-foreground cursor-pointer outline-hidden",
                      writingMode === opt.mode && "text-foreground"
                    )}
                  >
                    <span className="w-3 shrink-0">
                      <DropdownMenu.ItemIndicator><Check size={12} aria-hidden="true" /></DropdownMenu.ItemIndicator>
                    </span>
                    {opt.icon}
                    {opt.label}
                  </DropdownMenu.RadioItem>
                ))}
              </DropdownMenu.RadioGroup>
              <DropdownMenu.Separator className="my-1 h-px bg-border" />
              <DropdownMenu.CheckboxItem
                checked={typewriterMode}
                onSelect={(e) => {
                  e.preventDefault();
                  useAppStore.getState().toggleTypewriterMode();
                }}
                className={cn(
                  "flex items-center gap-2 px-3 py-1.5 text-xs text-muted-foreground data-[highlighted]:bg-foreground/5 data-[highlighted]:text-foreground cursor-pointer outline-hidden",
                  typewriterMode && "text-foreground"
                )}
              >
                <span className="w-3 shrink-0">
                  <DropdownMenu.ItemIndicator><Check size={12} aria-hidden="true" /></DropdownMenu.ItemIndicator>
                </span>
                <AlignCenter size={12} aria-hidden="true" />
                {t("status.typewriter")}
              </DropdownMenu.CheckboxItem>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>

        <div className="flex items-center gap-0.5 rounded-sm bg-foreground/5 p-0.5">
          <button
            onClick={() => setEditorZoom(useAppStore.getState().settings.editorZoom - 0.1)}
            className="p-1.5 rounded-sm text-muted-foreground hover:text-foreground transition-colors"
            aria-label={t("statusBar.zoomOut", "Zoom out")}
            title={t("statusBar.zoomOut", "Zoom out")}
          >
            <Minus size={12} aria-hidden="true" />
          </button>
          <button
            onClick={resetEditorZoom}
            className="px-1.5 py-1 rounded-sm text-caption tabular-nums text-muted-foreground hover:text-foreground transition-colors"
            aria-label={t("statusBar.zoomReset", "Reset zoom")}
            title={t("statusBar.zoomReset", "Reset zoom")}
          >
            {Math.round(editorZoom * 100)}%
          </button>
          <button
            onClick={() => setEditorZoom(useAppStore.getState().settings.editorZoom + 0.1)}
            className="p-1.5 rounded-sm text-muted-foreground hover:text-foreground transition-colors"
            aria-label={t("statusBar.zoomIn", "Zoom in")}
            title={t("statusBar.zoomIn", "Zoom in")}
          >
            <Plus size={12} aria-hidden="true" />
          </button>
        </div>

        {/* Spellcheck language picker */}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              className={cn(
                "flex items-center gap-1 p-0.5 rounded-sm transition-colors data-[state=open]:text-foreground",
                spellcheckLanguage === "disabled"
                  ? "text-muted-foreground hover:text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
              title={t("statusBar.spellcheck", "Spellcheck")}
            >
              <SpellCheck size={12} aria-hidden="true" />
              <span className="text-caption uppercase tabular-nums">
                {spellcheckLanguage === "disabled"
                  ? t("statusBar.spellcheck.short.off", "Off")
                  : spellcheckLanguage}
              </span>
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              side="top"
              sideOffset={6}
              className="z-(--z-popover) min-w-[140px] rounded-lg border border-border bg-popover py-1 shadow-lg"
            >
              <DropdownMenu.RadioGroup
                value={spellcheckLanguage}
                onValueChange={(value) => {
                  markManualLanguageOverride();
                  setSpellcheckLanguage(value as SpellcheckLanguage);
                }}
              >
                {SPELLCHECK_OPTIONS.map((opt) => (
                  <DropdownMenu.RadioItem
                    key={opt.value}
                    value={opt.value}
                    className={cn(
                      "flex items-center gap-2 px-3 py-1.5 text-xs text-muted-foreground data-[highlighted]:bg-foreground/5 data-[highlighted]:text-foreground cursor-pointer outline-hidden",
                      spellcheckLanguage === opt.value && "text-foreground"
                    )}
                  >
                    <span className="w-3 shrink-0">
                      <DropdownMenu.ItemIndicator><Check size={12} aria-hidden="true" /></DropdownMenu.ItemIndicator>
                    </span>
                    {t(opt.labelKey, opt.fallback)}
                  </DropdownMenu.RadioItem>
                ))}
              </DropdownMenu.RadioGroup>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>

        {/* Card Mode toggle */}
        {!isCardMode && (
          <>
            <span aria-hidden="true" className="text-muted-foreground">|</span>
            <button
              onClick={handleToggleCardMode}
              className="flex items-center gap-1 px-1 py-0.5 rounded-sm text-muted-foreground hover:text-foreground transition-colors"
              title={t("cardMode.enter", "Card Mode")}
              data-onboard="card-mode"
            >
              <LayoutTemplate size={11} aria-hidden="true" />
              <span className="text-caption">{t("cardMode.cardMode", "Card")}</span>
            </button>
          </>
        )}

        {currentFile && currentFile !== NEW_FILE && (
          <>
            <span aria-hidden="true" className="text-muted-foreground">|</span>
            <button
              onClick={() => void revealPath(currentFile)}
              className="p-1.5 rounded-sm text-muted-foreground hover:text-foreground transition-colors"
              aria-label={t(revealLabelKey(platform))}
              title={t(revealLabelKey(platform))}
            >
              <FolderOpen size={11} aria-hidden="true" />
            </button>
          </>
        )}

        <span aria-hidden="true" className="text-muted-foreground">|</span>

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
                aria-label={t("status.setGoal")}
                className="w-16 h-6 px-1 text-caption rounded-sm border border-control bg-secondary text-foreground outline-hidden focus:border-primary"
                // eslint-disable-next-line jsx-a11y/no-autofocus -- the field opens on the user's own action
                autoFocus
              />
              <button
                onClick={handleSetGoal}
                className="text-caption text-primary hover:text-primary/80"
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
              className="flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
              title={t("status.setGoal")}
            >
              <Target size={10} aria-hidden="true" />
              <span>{t("status.goal")}</span>
            </motion.button>
          )}
        </AnimatePresence>

        {/* Save state indicator: announced as it changes */}
        <span role="status" className="flex items-center">
        <AnimatePresence mode="wait">
          {saveState === "saving" && (
            <motion.span
              key="saving"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-1 text-muted-foreground"
            >
              <Loader2 size={10} className="animate-spin" aria-hidden="true" />
              {t("editor.saving")}
            </motion.span>
          )}
          {saveState === "saved" && (
            <motion.span
              key="saved"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-1 text-success"
            >
              <Check size={10} aria-hidden="true" />
              {t("editor.saved")}
            </motion.span>
          )}
          {saveState === "idle" && isUnsaved && (
            <motion.span
              key="unsaved"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-muted-foreground"
            >
              {t("editor.unsaved")}
            </motion.span>
          )}
        </AnimatePresence>
        </span>
      </div>
    </motion.div>
  );
}

// Small stepper control used inside the pomodoro popover
function PomodoroSetting({
  label, value, min, max, onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted-foreground flex-1">{label}</span>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon"
          onClick={() => onChange(Math.max(min, value - 1))}
          aria-label={t("pomodoro.decrease", { label })}
          className="text-base leading-none"
        ><span aria-hidden="true">−</span></Button>
        <span className="w-6 text-center tabular-nums text-foreground" aria-live="polite">{value}</span>
        <Button variant="ghost" size="icon"
          onClick={() => onChange(Math.min(max, value + 1))}
          aria-label={t("pomodoro.increase", { label })}
          className="text-base leading-none"
        ><span aria-hidden="true">+</span></Button>
      </div>
    </div>
  );
}
