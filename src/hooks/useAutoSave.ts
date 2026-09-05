import { useEffect, useRef, useCallback } from "react";
import { useAppStore } from "@/stores/app-store";
import { atomicWriteFile, getFileMtime } from "@/lib/tauri";
import { htmlToMarkdown } from "@/lib/markdown";
import { NEW_FILE } from "@/lib/path-utils";
import i18n from "@/i18n";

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
      // External-change guard: if the file on disk is newer than the version
      // we loaded, someone else wrote it — ask before overwriting their work.
      if (tab?.lastKnownMtime) {
        const diskMtime = await getFileMtime(currentFile);
        if (diskMtime !== null && diskMtime > tab.lastKnownMtime) {
          const { ask } = await import("@tauri-apps/plugin-dialog");
          const overwrite = await ask(
            i18n.t("conflict.overwritePrompt", "This file was changed outside Lettera. Overwrite it with your version?"),
            {
              title: "Lettera",
              kind: "warning",
              okLabel: i18n.t("conflict.overwrite", "Overwrite"),
              cancelLabel: i18n.t("common.cancel", "Cancel"),
            },
          );
          if (!overwrite) {
            // Acknowledge the disk version so the prompt doesn't repeat on
            // every auto-save tick (the user chose to keep their edits), and
            // offer the opposite resolution — reload the external version.
            void state.refreshTabMtime(currentFile);
            const { toast } = await import("sonner");
            toast.warning(i18n.t("conflict.keptLocal", "Keeping your version"), {
              description: i18n.t("conflict.keptLocalDesc", "The next save will overwrite the external changes."),
              action: {
                label: i18n.t("conflict.reload", "Reload from disk"),
                onClick: () => void useAppStore.getState().reloadTabFromDisk(currentFile),
              },
              duration: 10000,
            });
            return;
          }
        }
      }

      state.setSaveState("saving");
      const html = getContent();
      const markdown = htmlToMarkdown(html);
      const frontmatter = tab?.frontmatter;
      const toWrite = frontmatter ? `${frontmatter}\n\n${markdown}` : markdown;
      await atomicWriteFile(currentFile, toWrite);
      // One door for local changes: the file is on disk, now the synced
      // document follows it. A no-op when the file is not in the vault.
      const { noteDocumentSaved } = await import("@/lib/document-saved");
      noteDocumentSaved(currentFile, toWrite);
      state.updateActiveTabInPane(activePaneIndex, { content: html, isUnsaved: false }, { syncMatchingPath: true });
      await state.refreshTabMtime(currentFile);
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
