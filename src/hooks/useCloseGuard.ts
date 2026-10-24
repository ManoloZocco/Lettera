import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { reportSaveError, saveAllDocuments } from "@/lib/tauri";
import { persistSessionNow } from "@/lib/session";

/**
 * Intercepts the window close event. If there are unsaved changes
 * in any tab, shows a native confirm dialog before closing.
 */
export function useCloseGuard() {
  const { t } = useTranslation();

  useEffect(() => {
    let unlisten: (() => void) | null = null;

    async function setup() {
      try {
        const { getCurrentWindow } = await import("@tauri-apps/api/window");
        const { ask } = await import("@tauri-apps/plugin-dialog");
        const appWindow = getCurrentWindow();

        unlisten = await appWindow.onCloseRequested(async (event) => {
          // Any tab counts, whatever the panes show: with a code view or an
          // image in front there is no TipTap editor, and the other tabs'
          // changes are still only in memory.
          const hasUnsaved = useAppStore.getState().panes.some((pane) => pane.tabs.some((t) => t.isUnsaved));

          if (!hasUnsaved) {
            // No unsaved changes — flush the session snapshot and close
            await persistSessionNow(useAppStore.getState()).catch(() => {});
            await appWindow.destroy();
            return;
          }

          event.preventDefault();

          const shouldSave = await ask(
            t("closeGuard.message"),
            {
              title: "Lettera",
              kind: "warning",
              okLabel: t("closeGuard.saveAndClose"),
              cancelLabel: t("closeGuard.discard"),
            }
          );

          if (shouldSave) {
            const failures = await saveAllDocuments();
            if (failures.length > 0) {
              // What could not be written exists nowhere else: closing now
              // would lose it. The window stays open, and each file says why.
              for (const failure of failures) {
                void reportSaveError(failure.error, failure.path, failure.encoding);
              }
              return;
            }
          }

          // Everything saved, or the user chose to discard it.
          await persistSessionNow(useAppStore.getState()).catch(() => {});
          await appWindow.destroy();
        });
      } catch {
        // Dev mode without Tauri — no-op
      }
    }

    setup();
    return () => unlisten?.();
  }, [t]);
}
