import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { saveAllDocuments } from "@/lib/tauri";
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
          const { panes, editor } = useAppStore.getState();

          // Check if any tab has unsaved changes
          const hasUnsaved = panes.some((pane) => pane.tabs.some((t) => t.isUnsaved));

          if (!hasUnsaved || !editor) {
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
            await saveAllDocuments();
          }

          // Close regardless (user chose save or discard, not cancel)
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
