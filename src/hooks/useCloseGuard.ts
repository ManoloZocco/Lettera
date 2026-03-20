import { useEffect } from "react";
import { useAppStore } from "@/stores/app-store";
import { saveCurrentDocument } from "@/lib/tauri";
import { NEW_FILE } from "@/lib/path-utils";

/**
 * Intercepts the window close event. If there are unsaved changes,
 * shows a native confirm dialog before closing.
 */
export function useCloseGuard() {
  useEffect(() => {
    let unlisten: (() => void) | null = null;

    async function setup() {
      try {
        const { getCurrentWindow } = await import("@tauri-apps/api/window");
        const { ask } = await import("@tauri-apps/plugin-dialog");
        const appWindow = getCurrentWindow();

        unlisten = await appWindow.onCloseRequested(async (event) => {
          const { isUnsaved, currentFile, editor } = useAppStore.getState();

          if (!isUnsaved || !editor) return; // No unsaved changes — close normally

          event.preventDefault();

          const shouldSave = await ask(
            "You have unsaved changes. Do you want to save before closing?",
            {
              title: "Lettera",
              kind: "warning",
              okLabel: "Save & Close",
              cancelLabel: "Discard",
            }
          );

          if (shouldSave && currentFile && currentFile !== NEW_FILE) {
            await saveCurrentDocument();
          }

          // Close regardless (user chose save or discard, not cancel)
          await appWindow.destroy();
        });
      } catch {
        // Dev mode without Tauri — no-op
      }
    }

    setup();
    return () => unlisten?.();
  }, []);
}
