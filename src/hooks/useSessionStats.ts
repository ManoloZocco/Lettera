import { useEffect, useRef, useCallback } from "react";
import { useAppStore } from "@/stores/app-store";

interface SessionStats {
  wordsAtStart: number;
  wordsWritten: number;
  sessionStartTime: number;
  lastActivityTime: number;
}

const IDLE_THRESHOLD = 30_000; // 30 seconds without typing = idle

let sessionStats: SessionStats = {
  wordsAtStart: 0,
  wordsWritten: 0,
  sessionStartTime: Date.now(),
  lastActivityTime: Date.now(),
};

/** Accumulated active seconds from completed activity windows */
let accumulatedActiveSeconds = 0;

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

  const getStats = useCallback(() => {
    // Calculate active seconds: accumulated + current window if not idle
    let totalActive = accumulatedActiveSeconds;
    const now = Date.now();
    const sinceLastActivity = now - sessionStats.lastActivityTime;
    if (sinceLastActivity < IDLE_THRESHOLD) {
      totalActive += Math.round(sinceLastActivity / 1000);
    }

    const minutes = Math.floor(totalActive / 60);
    const wordsPerMinute = minutes > 0
      ? Math.round(sessionStats.wordsWritten / minutes)
      : 0;

    return {
      wordsWritten: sessionStats.wordsWritten,
      activeMinutes: minutes,
      wordsPerMinute,
    };
  }, []);

  return { getStats };
}
