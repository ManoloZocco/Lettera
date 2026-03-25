import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAppStore } from "@/stores/app-store";
import { NEW_FILE } from "@/lib/path-utils";
import { todayKey, upsertDailyRecord } from "@/lib/writing-stats";

type PomodoroPhase = "idle" | "work" | "break" | "longBreak";

const WORK_SEC = 25 * 60;
const SHORT_BREAK_SEC = 5 * 60;
const LONG_BREAK_SEC = 15 * 60;
const SESSIONS_BEFORE_LONG_BREAK = 4;

function formatClampMsToSec(msLeft: number): number {
  return Math.max(0, Math.ceil(msLeft / 1000));
}

async function maybeNotify(_title: string, _body: string) {}

export function usePomodoro() {
  const updateWritingStats = useAppStore((s) => s.updateWritingStats);
  const currentFile = useAppStore((s) => s.currentFile);

  const [phase, setPhase] = useState<PomodoroPhase>("idle");
  const [timeLeftSec, setTimeLeftSec] = useState(0);

  // Work sessions completed in the current cycle (excluding the in-progress one).
  const [workSessionsInCycle, setWorkSessionsInCycle] = useState(0);

  const phaseRef = useRef<PomodoroPhase>(phase);
  const workSessionsInCycleRef = useRef(workSessionsInCycle);
  const targetTimeMsRef = useRef<number | null>(null);

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { workSessionsInCycleRef.current = workSessionsInCycle; }, [workSessionsInCycle]);

  const isRunning = phase !== "idle";

  const durations = useMemo(
    () => ({
      work: WORK_SEC,
      break: SHORT_BREAK_SEC,
      longBreak: LONG_BREAK_SEC,
    }),
    [],
  );

  const stop = useCallback(() => {
    setPhase("idle");
    setTimeLeftSec(0);
    setWorkSessionsInCycle(0);
    targetTimeMsRef.current = null;
  }, []);

  const start = useCallback(() => {
    setPhase("work");
    setTimeLeftSec(WORK_SEC);
    setWorkSessionsInCycle(0);
    targetTimeMsRef.current = Date.now() + WORK_SEC * 1000;
  }, []);

  const toggle = useCallback(() => {
    if (phaseRef.current === "idle") start();
    else stop();
  }, [start, stop]);

  useEffect(() => {
    if (phase === "idle") return;

    const interval = window.setInterval(() => {
      const target = targetTimeMsRef.current;
      if (!target) return;

      const msLeft = target - Date.now();
      const nextSec = formatClampMsToSec(msLeft);
      setTimeLeftSec(nextSec);

      if (msLeft > 0) return;

      // We completed this phase.
      const completedPhase = phaseRef.current;
      targetTimeMsRef.current = null;

      if (completedPhase === "work") {
        const files = currentFile && currentFile !== NEW_FILE ? [currentFile] : [];
        const date = todayKey();

        updateWritingStats((stats) => upsertDailyRecord(stats, date, 0, 0, files, 1));

        const nextCount = workSessionsInCycleRef.current + 1;
        const isLongBreak = nextCount >= SESSIONS_BEFORE_LONG_BREAK;

        setWorkSessionsInCycle(isLongBreak ? 0 : nextCount);
        setPhase(isLongBreak ? "longBreak" : "break");
        setTimeLeftSec(isLongBreak ? durations.longBreak : durations.break);

        targetTimeMsRef.current = Date.now() + (isLongBreak ? durations.longBreak : durations.break) * 1000;
        void maybeNotify("Pomodoro", isLongBreak ? "Work completed. Long break!" : "Work completed. Short break!");
        return;
      }

      if (completedPhase === "break" || completedPhase === "longBreak") {
        setPhase("work");
        setTimeLeftSec(WORK_SEC);
        targetTimeMsRef.current = Date.now() + WORK_SEC * 1000;
        void maybeNotify("Pomodoro", "Break completed. Back to work!");
        return;
      }
    }, 250);

    return () => window.clearInterval(interval);
  }, [phase, currentFile, durations, updateWritingStats]);

  return {
    phase,
    timeLeftSec,
    isRunning,
    toggle,
  };
}

