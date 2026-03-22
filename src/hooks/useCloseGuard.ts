import { useEffect } from "react";
import { useAppStore } from "@/stores/app-store";
import { saveAllDocuments } from "@/lib/tauri";

/**
 * Intercepts the window close event. If there are unsaved changes
 * in any tab, shows a native confirm dialog before closing.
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
          const { tabs, editor } = useAppStore.getState();

          // Check if any tab has unsaved changes
          const hasUnsaved = tabs.some((t) => t.isUnsaved);

          if (!hasUnsaved || !editor) {
            // No unsaved changes — close immediately
            await appWindow.destroy();
            return;
          }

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

          if (shouldSave) {
            await saveAllDocuments();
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
