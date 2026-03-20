import { useEffect, useRef, useCallback } from "react";
import { useAppStore } from "@/stores/app-store";
import { writeFile } from "@/lib/tauri";
import { htmlToMarkdown } from "@/lib/markdown";
import { NEW_FILE } from "@/lib/path-utils";

export function useAutoSave(getContent: () => string) {
  const isUnsaved = useAppStore((s) => s.isUnsaved);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const save = useCallback(async () => {
    const { isUnsaved: unsaved, currentFile, setUnsaved } = useAppStore.getState();
    if (!currentFile || currentFile === NEW_FILE || !unsaved) return;

    try {
      const html = getContent();
      const markdown = htmlToMarkdown(html);
      await writeFile(currentFile, markdown);
      setUnsaved(false);
    } catch (err) {
      console.error("Auto-save failed:", err);
    }
  }, [getContent]);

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
    const handleBlur = () => save();

    window.addEventListener("blur", handleBlur);
    return () => window.removeEventListener("blur", handleBlur);
  }, [save]);

  // Save on visibility change (tab switch)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) save();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [save]);

  return { save };
}
