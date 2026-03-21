import { useEffect, useRef, useCallback } from "react";
import { useAppStore } from "@/stores/app-store";
import { upsertDailyRecord, todayKey, calculateLongestStreak } from "@/lib/writing-stats";
import { NEW_FILE } from "@/lib/path-utils";

interface SessionStats {
  wordsAtStart: number;
  wordsWritten: number;
  sessionStartTime: number;
  lastActivityTime: number;
}

const IDLE_THRESHOLD = 30_000; // 30 seconds without typing = idle
const FLUSH_INTERVAL = 60_000; // flush to store every 60 seconds

let sessionStats: SessionStats = {
  wordsAtStart: 0,
  wordsWritten: 0,
  sessionStartTime: Date.now(),
  lastActivityTime: Date.now(),
};

/** Accumulated active seconds from completed activity windows */
let accumulatedActiveSeconds = 0;

/** Track what was last flushed so we only add deltas */
let lastFlushedWords = -1;
let lastFlushedSeconds = 0;

/** Compute total active seconds: accumulated + current window if not idle */
function getTotalActiveSeconds(): number {
  let total = accumulatedActiveSeconds;
  const sinceLastActivity = Date.now() - sessionStats.lastActivityTime;
  if (sinceLastActivity < IDLE_THRESHOLD) {
    total += Math.round(sinceLastActivity / 1000);
  }
  return total;
}

function flushToStore() {
  const currentWords = sessionStats.wordsWritten;
  const totalActive = getTotalActiveSeconds();

  // On first flush, set a baseline — don't write 0-delta
  if (lastFlushedWords === -1) {
    lastFlushedWords = currentWords;
    lastFlushedSeconds = totalActive;
    return;
  }

  const wordsDelta = currentWords - lastFlushedWords;
  const secondsDelta = totalActive - lastFlushedSeconds;

  // Nothing new to flush
  if (wordsDelta <= 0 && secondsDelta <= 0) return;

  const state = useAppStore.getState();
  const currentFile = state.currentFile;
  const dailyGoal = state.settings.dailyWordGoal;
  const files = currentFile && currentFile !== NEW_FILE ? [currentFile] : [];
  const date = todayKey();

  state.updateWritingStats((stats) => {
    const updated = upsertDailyRecord(
      stats,
      date,
      Math.max(0, wordsDelta),
      Math.max(0, secondsDelta),
      files,
    );

    // Update longest streak if daily goal is set
    if (dailyGoal > 0) {
      const longest = calculateLongestStreak(updated.daily, dailyGoal);
      if (longest > updated.longestStreak) {
        return { ...updated, longestStreak: longest };
      }
    }

    return updated;
  });

  lastFlushedWords = currentWords;
  lastFlushedSeconds = totalActive;
}

export function useSessionStats() {
  const editor = useAppStore((s) => s.editor);
  const initializedRef = useRef(false);

  // Initialize session on first editor mount
  useEffect(() => {
    if (!editor || initializedRef.current) return;
    initializedRef.current = true;

    const currentWords = editor.storage.characterCount?.words() ?? 0;
    sessionStats = {
      wordsAtStart: currentWords,
      wordsWritten: 0,
      sessionStartTime: Date.now(),
      lastActivityTime: Date.now(),
    };
    accumulatedActiveSeconds = 0;
    lastFlushedWords = -1;
    lastFlushedSeconds = 0;
  }, [editor]);

  // Track word count changes and active time
  useEffect(() => {
    if (!editor) return;

    const handleUpdate = () => {
      const now = Date.now();
      const currentWords = editor.storage.characterCount?.words() ?? 0;
      const net = currentWords - sessionStats.wordsAtStart;
      sessionStats.wordsWritten = Math.max(0, net);

      // Accumulate active time from last activity window
      const elapsed = now - sessionStats.lastActivityTime;
      if (elapsed < IDLE_THRESHOLD) {
        accumulatedActiveSeconds += Math.round(elapsed / 1000);
      }

      sessionStats.lastActivityTime = now;
    };

    editor.on("update", handleUpdate);
    return () => { editor.off("update", handleUpdate); };
  }, [editor]);

  // Periodic flush to store (every 60s)
  useEffect(() => {
    const interval = setInterval(flushToStore, FLUSH_INTERVAL);
    return () => clearInterval(interval);
  }, []);

  // Flush on window blur / visibility change
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) flushToStore();
    };
    const handleBlur = () => flushToStore();

    window.addEventListener("blur", handleBlur);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("blur", handleBlur);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  const getStats = useCallback(() => {
    const totalActive = getTotalActiveSeconds();
    const minutes = Math.floor(totalActive / 60);
    const wordsPerMinute = minutes > 0
      ? Math.round(sessionStats.wordsWritten / minutes)
      : 0;

    return {
      wordsWritten: sessionStats.wordsWritten,
      activeMinutes: minutes,
      activeSeconds: totalActive,
      wordsPerMinute,
    };
  }, []);

  return { getStats };
}
