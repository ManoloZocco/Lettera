import { useEffect, useRef, useCallback } from "react";
import { useAppStore } from "@/stores/app-store";
import { atomicWriteFile } from "@/lib/tauri";
import { htmlToMarkdown } from "@/lib/markdown";
import { NEW_FILE } from "@/lib/path-utils";

export function useAutoSave(getContent: () => string, paneIndex?: 0 | 1) {
  const isUnsaved = useAppStore((s) => {
    if (paneIndex === undefined) return s.isUnsaved;
    const pane = s.panes[paneIndex];
    return pane.tabs.find((t) => t.id === pane.activeTabId)?.isUnsaved ?? false;
  });
  const autoSaveInterval = useAppStore((s) => s.settings.autoSaveInterval);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savingRef = useRef(false);

  const save = useCallback(async () => {
    if (savingRef.current) return;
    const state = useAppStore.getState();
    const activePaneIndex = paneIndex ?? state.activePaneIndex;
    const pane = state.panes[activePaneIndex];
    const tab = pane.tabs.find((t) => t.id === pane.activeTabId);
    const currentFile = tab?.path ?? state.currentFile;
    const unsaved = tab?.isUnsaved ?? state.isUnsaved;
    if (!currentFile || currentFile === NEW_FILE || !unsaved || tab?.isCardMode) return;

    savingRef.current = true;
    try {
      state.setSaveState("saving");
      const html = getContent();
      const markdown = htmlToMarkdown(html);
      await atomicWriteFile(currentFile, markdown);
      state.updateActiveTabInPane(activePaneIndex, { content: html, isUnsaved: false }, { syncMatchingPath: true });
      state.setSaveState("saved");

      // Flash "Saved" for 2 seconds then return to idle
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      flashTimerRef.current = setTimeout(() => {
        useAppStore.getState().setSaveState("idle");
      }, 2000);
    } catch (err) {
      console.error("Auto-save failed:", err);
      useAppStore.getState().setSaveState("idle");
    } finally {
      savingRef.current = false;
    }
  }, [getContent, paneIndex]);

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
