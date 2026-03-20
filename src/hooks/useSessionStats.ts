import { useEffect, useRef, useCallback } from "react";
import { useAppStore } from "@/stores/app-store";

interface SessionStats {
  wordsAtStart: number;
  wordsWritten: number;
  sessionStartTime: number;
  activeSeconds: number;
  lastActivityTime: number;
}

const IDLE_THRESHOLD = 30_000; // 30 seconds without typing = idle

let sessionStats: SessionStats = {
  wordsAtStart: 0,
  wordsWritten: 0,
  sessionStartTime: Date.now(),
  activeSeconds: 0,
  lastActivityTime: Date.now(),
};

let activeTimer: ReturnType<typeof setInterval> | null = null;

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
      activeSeconds: 0,
      lastActivityTime: Date.now(),
    };

    // Start active time tracking
    if (activeTimer) clearInterval(activeTimer);
    activeTimer = setInterval(() => {
      const now = Date.now();
      if (now - sessionStats.lastActivityTime < IDLE_THRESHOLD) {
        sessionStats.activeSeconds++;
      }
    }, 1000);

    return () => {
      if (activeTimer) {
        clearInterval(activeTimer);
        activeTimer = null;
      }
    };
  }, [editor]);

  // Track word count changes
  useEffect(() => {
    if (!editor) return;

    const handleUpdate = () => {
      const currentWords = editor.storage.characterCount?.words() ?? 0;
      const net = currentWords - sessionStats.wordsAtStart;
      sessionStats.wordsWritten = Math.max(0, net);
      sessionStats.lastActivityTime = Date.now();
    };

    editor.on("update", handleUpdate);
    return () => { editor.off("update", handleUpdate); };
  }, [editor]);

  const getStats = useCallback(() => {
    const minutes = Math.floor(sessionStats.activeSeconds / 60);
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
