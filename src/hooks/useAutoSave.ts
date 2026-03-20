import { useEffect, useRef, useCallback } from "react";
import { useAppStore } from "@/stores/app-store";

export function useAutoSave(getContent: () => string) {
  const currentFile = useAppStore((s) => s.currentFile);
  const isUnsaved = useAppStore((s) => s.isUnsaved);
  const setUnsaved = useAppStore((s) => s.setUnsaved);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const save = useCallback(async () => {
    if (!currentFile || currentFile === "__new__" || !isUnsaved) return;

    try {
      const { writeFile } = await import("@/lib/tauri");
      const content = getContent();
      await writeFile(currentFile, content);
      setUnsaved(false);
    } catch (err) {
      console.error("Auto-save failed:", err);
    }
  }, [currentFile, isUnsaved, setUnsaved, getContent]);

  // Debounced auto-save: 2 seconds after last edit
  useEffect(() => {
    if (!isUnsaved) return;

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(save, 2000);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [isUnsaved, save]);

  // Save on window blur (focus loss)
  useEffect(() => {
    const handleBlur = () => {
      if (isUnsaved) save();
    };

    window.addEventListener("blur", handleBlur);
    return () => window.removeEventListener("blur", handleBlur);
  }, [isUnsaved, save]);

  // Save on visibility change (tab switch)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && isUnsaved) save();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [isUnsaved, save]);

  return { save };
}
