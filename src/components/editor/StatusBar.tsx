import { useState, useEffect, useRef, useReducer } from "react";
import { useTranslation } from "react-i18next";
import type { Editor } from "@tiptap/react";
import { motion, AnimatePresence } from "framer-motion";
import { useAppStore } from "@/stores/app-store";
import { useSessionStats } from "@/hooks/useSessionStats";
import { markManualLanguageOverride } from "@/lib/language-detect";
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
import { usePomodoro } from "@/hooks/usePomodoro";
import type { SpellcheckLanguage } from "@/stores/app-store";

interface StatusBarProps {
  editor: Editor;
  paneIndex?: 0 | 1;
}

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
      className="statusbar-container flex items-center justify-between px-4 py-1.5 text-[11px] text-muted-foreground/60 select-none shrink-0 overflow-x-auto"
      style={{ backgroundColor: "rgba(0, 0, 0, 0.02)" }}
    >
      <div className="flex items-center gap-3 shrink-0">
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

        {/* Cursor position */}
        <span className="text-muted-foreground/20">|</span>
        <button
          onClick={() => requestGoToLine()}
          className="tabular-nums text-muted-foreground/50 hover:text-muted-foreground transition-colors"
          title={t("statusBar.cursorPosition", "Go to line")}
        >
          {t("statusBar.ln", "Ln")} {line} · {t("statusBar.col", "Col")} {col}
        </button>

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
        <div className="relative">
          <button
            ref={pomodoroButtonRef}
            onClick={() => setPomodoroPopoverOpen((v) => !v)}
            className={cn(
              "flex items-center gap-1.5 px-1.5 py-0.5 rounded transition-colors group",
              pomodoroPhase === "work" && !pomodoroPaused && "text-orange-500 bg-orange-500/5 hover:bg-orange-500/10",
              pomodoroPhase === "work" && pomodoroPaused && "text-orange-400/60 bg-orange-500/5 hover:bg-orange-500/10",
              (pomodoroPhase === "break" || pomodoroPhase === "longBreak") && "text-teal-500 bg-teal-500/5 hover:bg-teal-500/10",
              pomodoroPhase === "idle" && "text-muted-foreground/40 hover:text-muted-foreground hover:bg-foreground/5"
            )}
          >
            <Timer size={10} className={cn(pomodoroPhase !== "idle" && !pomodoroPaused && "animate-pulse")} />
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

          {/* Pomodoro popover */}
          <AnimatePresence>
            {pomodoroPopoverOpen && (
              <motion.div
                ref={pomodoroPopoverRef}
                initial={{ opacity: 0, y: 4, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.97 }}
                transition={{ duration: 0.12 }}
                className="absolute bottom-full mb-2 left-0 z-50 w-56 rounded-lg border border-border bg-background shadow-lg p-3 text-[11px]"
              >
                {/* Timer display */}
                <div className={cn(
                  "text-center text-2xl font-mono font-semibold mb-2 tabular-nums",
                  pomodoroPhase === "work" && !pomodoroPaused && "text-orange-500",
                  pomodoroPhase === "work" && pomodoroPaused && "text-orange-400/60",
                  (pomodoroPhase === "break" || pomodoroPhase === "longBreak") && "text-teal-500",
                  pomodoroPhase === "idle" && "text-muted-foreground/40",
                )}>
                  {pomodoroPhase === "idle"
                    ? formatMmSs(pomodoroWorkDuration * 60)
                    : formatMmSs(pomodoroTimeLeftSec)}
                </div>

                {/* Phase label */}
                <div className="text-center text-muted-foreground/50 mb-3 text-[10px]">
                  {pomodoroPhase === "idle" && "Pronto"}
                  {pomodoroPhase === "work" && !pomodoroPaused && `Sessione ${workSessionsInCycle + 1}/${pomodoroSessionsUntilLongBreak}`}
                  {pomodoroPhase === "work" && pomodoroPaused && "In pausa"}
                  {pomodoroPhase === "break" && "Pausa breve"}
                  {pomodoroPhase === "longBreak" && "Pausa lunga"}
                </div>

                {/* Controls */}
                <div className="flex items-center justify-center gap-2 mb-3">
                  {pomodoroPhase === "idle" ? (
                    <button
                      onClick={pomodoroStart}
                      className="flex items-center gap-1 px-3 py-1 rounded bg-orange-500 text-white hover:bg-orange-600 transition-colors text-[11px] font-medium"
                    >
                      <Play size={10} />
                      Avvia
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={pomodoroPause}
                        className="flex items-center gap-1 px-2 py-1 rounded bg-foreground/8 hover:bg-foreground/15 transition-colors text-foreground/70"
                        title={pomodoroPaused ? "Riprendi" : "Pausa"}
                      >
                        {pomodoroPaused ? <Play size={10} /> : <Pause size={10} />}
                      </button>
                      <button
                        onClick={pomodoroStop}
                        className="flex items-center gap-1 px-2 py-1 rounded bg-foreground/8 hover:bg-foreground/15 transition-colors text-foreground/70"
                        title="Stop"
                      >
                        <Square size={10} />
                      </button>
                    </>
                  )}
                </div>

                {/* Settings */}
                <div className="border-t border-border pt-2 space-y-1.5">
                  <PomodoroSetting
                    label="Sessione (min)"
                    value={pomodoroWorkDuration}
                    min={1} max={90}
                    onChange={setPomodoroWorkDuration}
                  />
                  <PomodoroSetting
                    label="Pausa breve (min)"
                    value={pomodoroShortBreakDuration}
                    min={1} max={30}
                    onChange={setPomodoroShortBreakDuration}
                  />
                  <PomodoroSetting
                    label="Pausa lunga (min)"
                    value={pomodoroLongBreakDuration}
                    min={1} max={60}
                    onChange={setPomodoroLongBreakDuration}
                  />
                  <PomodoroSetting
                    label="Sessioni per ciclo"
                    value={pomodoroSessionsUntilLongBreak}
                    min={1} max={10}
                    onChange={setPomodoroSessionsUntilLongBreak}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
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

      <div className="flex items-center gap-2 shrink-0">
        {/* Writing mode: single selector — the 4 modes are mutually exclusive,
            so one labelled control replaces a row of cryptic icon toggles.
            Typewriter is orthogonal and lives in the same menu as a switch. */}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              data-onboard="writing-modes"
              className={cn(
                "flex items-center gap-1 px-1.5 py-0.5 rounded transition-colors data-[state=open]:text-foreground",
                writingMode !== "normal" || typewriterMode
                  ? "text-primary bg-primary/5 hover:bg-primary/10"
                  : "text-muted-foreground/40 hover:text-muted-foreground hover:bg-foreground/5"
              )}
              title={t("status.writingMode", "Writing mode")}
            >
              {writingMode === "focus" && <Eye size={11} />}
              {writingMode === "distraction" && <Maximize size={11} />}
              {writingMode === "dialogue" && <MessageSquareQuote size={11} />}
              {writingMode === "normal" && <Pen size={11} />}
              <span className="text-[10px]">
                {writingMode === "focus" && t("status.mode.short.focus", "Focus")}
                {writingMode === "distraction" && t("status.mode.short.distraction", "Distraction-free")}
                {writingMode === "dialogue" && t("status.mode.short.dialogue", "Dialogue")}
                {writingMode === "normal" && t("status.mode.short.normal", "Normal")}
              </span>
              {typewriterMode && <AlignCenter size={9} />}
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              side="top"
              sideOffset={6}
              className="z-50 min-w-[190px] rounded-lg border border-border bg-popover py-1 shadow-lg"
            >
              {(
                [
                  { mode: "normal", icon: <Pen size={12} />, label: t("status.normal", "Normal") },
                  { mode: "focus", icon: <Eye size={12} />, label: t("status.focus") },
                  { mode: "dialogue", icon: <MessageSquareQuote size={12} />, label: t("status.dialogueFocus") },
                  { mode: "distraction", icon: <Maximize size={12} />, label: t("status.distractionFree") },
                ] as const
              ).map((opt) => (
                <DropdownMenu.Item
                  key={opt.mode}
                  onSelect={() => setWritingMode(opt.mode)}
                  className={cn(
                    "flex items-center gap-2 px-3 py-1.5 text-xs text-muted-foreground hover:bg-foreground/5 hover:text-foreground cursor-pointer outline-hidden",
                    writingMode === opt.mode && "text-foreground"
                  )}
                >
                  <span className="w-3 shrink-0">
                    {writingMode === opt.mode ? <Check size={12} /> : null}
                  </span>
                  {opt.icon}
                  {opt.label}
                </DropdownMenu.Item>
              ))}
              <DropdownMenu.Separator className="my-1 h-px bg-border" />
              <DropdownMenu.Item
                onSelect={(e) => {
                  e.preventDefault();
                  useAppStore.getState().toggleTypewriterMode();
                }}
                className={cn(
                  "flex items-center gap-2 px-3 py-1.5 text-xs text-muted-foreground hover:bg-foreground/5 hover:text-foreground cursor-pointer outline-hidden",
                  typewriterMode && "text-foreground"
                )}
              >
                <span className="w-3 shrink-0">
                  {typewriterMode ? <Check size={12} /> : null}
                </span>
                <AlignCenter size={12} />
                {t("status.typewriter")}
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>

        <div className="flex items-center gap-0.5 rounded bg-foreground/5 p-0.5">
          <button
            onClick={() => setEditorZoom(useAppStore.getState().settings.editorZoom - 0.1)}
            className="p-0.5 rounded text-muted-foreground/40 hover:text-muted-foreground transition-colors"
            title={t("statusBar.zoomOut", "Zoom out")}
          >
            <Minus size={11} />
          </button>
          <button
            onClick={resetEditorZoom}
            className="px-1 rounded text-[10px] tabular-nums text-muted-foreground/50 hover:text-muted-foreground transition-colors"
            title={t("statusBar.zoomReset", "Reset zoom")}
          >
            {Math.round(editorZoom * 100)}%
          </button>
          <button
            onClick={() => setEditorZoom(useAppStore.getState().settings.editorZoom + 0.1)}
            className="p-0.5 rounded text-muted-foreground/40 hover:text-muted-foreground transition-colors"
            title={t("statusBar.zoomIn", "Zoom in")}
          >
            <Plus size={11} />
          </button>
        </div>

        {/* Spellcheck language picker */}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              className={cn(
                "flex items-center gap-1 p-0.5 rounded transition-colors data-[state=open]:text-foreground",
                spellcheckLanguage === "disabled"
                  ? "text-muted-foreground/30 hover:text-muted-foreground"
                  : "text-muted-foreground/40 hover:text-muted-foreground"
              )}
              title={t("statusBar.spellcheck", "Spellcheck")}
            >
              <SpellCheck size={12} />
              <span className="text-[10px] uppercase tabular-nums">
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
              className="z-50 min-w-[140px] rounded-lg border border-border bg-popover py-1 shadow-lg"
            >
              {SPELLCHECK_OPTIONS.map((opt) => (
                <DropdownMenu.Item
                  key={opt.value}
                  onSelect={() => { markManualLanguageOverride(); setSpellcheckLanguage(opt.value); }}
                  className={cn(
                    "flex items-center gap-2 px-3 py-1.5 text-xs text-muted-foreground hover:bg-foreground/5 hover:text-foreground cursor-pointer outline-hidden",
                    spellcheckLanguage === opt.value && "text-foreground"
                  )}
                >
                  <span className="w-3 shrink-0">
                    {spellcheckLanguage === opt.value ? <Check size={12} /> : null}
                  </span>
                  {t(opt.labelKey, opt.fallback)}
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>

        {/* Card Mode toggle */}
        {!isCardMode && (
          <>
            <span className="text-muted-foreground/20">|</span>
            <button
              onClick={handleToggleCardMode}
              className="flex items-center gap-1 px-1 py-0.5 rounded text-muted-foreground/40 hover:text-muted-foreground transition-colors"
              title={t("cardMode.enter", "Card Mode")}
              data-onboard="card-mode"
            >
              <LayoutTemplate size={11} />
              <span className="text-[10px]">{t("cardMode.cardMode", "Card")}</span>
            </button>
          </>
        )}

        {currentFile && currentFile !== NEW_FILE && (
          <>
            <span className="text-muted-foreground/20">|</span>
            <button
              onClick={() => void revealPath(currentFile)}
              className="p-0.5 rounded text-muted-foreground/40 hover:text-muted-foreground transition-colors"
              title={t("sidebar.contextMenu.reveal", "Mostra nel Finder")}
            >
              <FolderOpen size={11} />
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
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted-foreground/60 flex-1">{label}</span>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onChange(Math.max(min, value - 1))}
          className="w-4 h-4 flex items-center justify-center rounded hover:bg-foreground/10 text-muted-foreground/60 hover:text-foreground transition-colors text-base leading-none"
        >−</button>
        <span className="w-6 text-center tabular-nums text-foreground/80">{value}</span>
        <button
          onClick={() => onChange(Math.min(max, value + 1))}
          className="w-4 h-4 flex items-center justify-center rounded hover:bg-foreground/10 text-muted-foreground/60 hover:text-foreground transition-colors text-base leading-none"
        >+</button>
      </div>
    </div>
  );
}
