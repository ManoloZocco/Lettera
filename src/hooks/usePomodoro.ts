import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAppStore } from "@/stores/app-store";
import { NEW_FILE } from "@/lib/path-utils";
import { todayKey, upsertDailyRecord } from "@/lib/writing-stats";

type PomodoroPhase = "idle" | "work" | "break" | "longBreak";

function formatClampMsToSec(msLeft: number): number {
  return Math.max(0, Math.ceil(msLeft / 1000));
}

async function maybeNotify(title: string, body: string) {
  try {
    const { isPermissionGranted, requestPermission, sendNotification } = await import("@tauri-apps/plugin-notification");
    let permissionGranted = await isPermissionGranted();
    if (!permissionGranted) {
      const permission = await requestPermission();
      permissionGranted = permission === "granted";
    }
    if (permissionGranted) {
      sendNotification({ title, body });
    }
  } catch (err) {
    console.error("Failed to send notification:", err);
  }
}

export function usePomodoro() {
  const updateWritingStats = useAppStore((s) => s.updateWritingStats);
  const currentFile = useAppStore((s) => s.currentFile);
  const settings = useAppStore((s) => s.settings);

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

  const durationsSec = useMemo(
    () => ({
      work: settings.pomodoroWorkDuration * 60,
      break: settings.pomodoroShortBreakDuration * 60,
      longBreak: settings.pomodoroLongBreakDuration * 60,
    }),
    [settings.pomodoroWorkDuration, settings.pomodoroShortBreakDuration, settings.pomodoroLongBreakDuration],
  );

  const stop = useCallback(() => {
    setPhase("idle");
    setTimeLeftSec(0);
    setWorkSessionsInCycle(0);
    targetTimeMsRef.current = null;
  }, []);

  const start = useCallback(() => {
    setPhase("work");
    const dur = durationsSec.work;
    setTimeLeftSec(dur);
    setWorkSessionsInCycle(0);
    targetTimeMsRef.current = Date.now() + dur * 1000;
  }, [durationsSec.work]);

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
        const isLongBreak = nextCount >= settings.pomodoroSessionsUntilLongBreak;

        setWorkSessionsInCycle(isLongBreak ? 0 : nextCount);
        setPhase(isLongBreak ? "longBreak" : "break");
        const nextDur = isLongBreak ? durationsSec.longBreak : durationsSec.break;
        setTimeLeftSec(nextDur);

        targetTimeMsRef.current = Date.now() + nextDur * 1000;
        void maybeNotify("Pomodoro", isLongBreak ? "Work completed. Long break!" : "Work completed. Short break!");
        return;
      }

      if (completedPhase === "break" || completedPhase === "longBreak") {
        setPhase("work");
        const nextDur = durationsSec.work;
        setTimeLeftSec(nextDur);
        targetTimeMsRef.current = Date.now() + nextDur * 1000;
        void maybeNotify("Pomodoro", "Break completed. Back to work!");
        return;
      }
    }, 250);

    return () => window.clearInterval(interval);
  }, [phase, currentFile, durationsSec, updateWritingStats, settings.pomodoroSessionsUntilLongBreak]);

  return {
    phase,
    timeLeftSec,
    isRunning,
    toggle,
    workSessionsInCycle,
  };
}

