import { useEffect, useRef, useCallback } from "react";
import { useAppStore } from "@/stores/app-store";
import { atomicWriteFile } from "@/lib/tauri";
import { htmlToMarkdown } from "@/lib/markdown";
import { NEW_FILE } from "@/lib/path-utils";

export function useAutoSave(getContent: () => string) {
  const isUnsaved = useAppStore((s) => s.isUnsaved);
  const autoSaveInterval = useAppStore((s) => s.settings.autoSaveInterval);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const save = useCallback(async () => {
    const { isUnsaved: unsaved, currentFile, setUnsaved, setSaveState } = useAppStore.getState();
    if (!currentFile || currentFile === NEW_FILE || !unsaved) return;

    try {
      setSaveState("saving");
      const html = getContent();
      const markdown = htmlToMarkdown(html);
      await atomicWriteFile(currentFile, markdown);
      setUnsaved(false);
      setSaveState("saved");

      // Flash "Saved" for 2 seconds then return to idle
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      flashTimerRef.current = setTimeout(() => {
        useAppStore.getState().setSaveState("idle");
      }, 2000);
    } catch (err) {
      console.error("Auto-save failed:", err);
      setSaveState("idle");
    }
  }, [getContent]);

  // Debounced auto-save: configurable interval after last edit (0 = disabled)
  useEffect(() => {
    if (!isUnsaved || autoSaveInterval <= 0) return;

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(save, autoSaveInterval);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [isUnsaved, save, autoSaveInterval]);

  // Save on window blur (focus loss) — always active regardless of interval setting
  useEffect(() => {
    const handleBlur = () => save();

    window.addEventListener("blur", handleBlur);
    return () => window.removeEventListener("blur", handleBlur);
  }, [save]);

  // Save on visibility change (tab switch) — always active
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) save();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [save]);

  // Clean up flash timer on unmount
  useEffect(() => {
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  return { save };
}
