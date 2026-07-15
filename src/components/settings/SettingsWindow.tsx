import { useCallback, useEffect, useState } from "react";
import { Toaster } from "sonner";
import { usePlatform } from "@/hooks/usePlatform";
import { SettingsSurface } from "./SettingsSurface";
import { SETTINGS_OPEN_TAB_EVENT, getSettingsWindowInitialTab } from "@/lib/settings-window";
import type { SettingsTabId } from "./settings-sections";

export function SettingsWindow() {
  const platform = usePlatform();
  const isMac = platform === "macos";
  const [activeTab, setActiveTab] = useState<SettingsTabId | null>(() =>
    getSettingsWindowInitialTab(),
  );

  const handleHeaderMouseDown = useCallback(
    async (event: React.MouseEvent<HTMLDivElement>) => {
      const target = event.target as HTMLElement;
      if (target.closest("button, a, input, select, textarea, [role='button']")) return;
      if (event.buttons !== 1) return;

      try {
        const { getCurrentWindow } = await import("@tauri-apps/api/window");
        const win = getCurrentWindow();
        if (event.detail === 2) {
          await win.toggleMaximize();
        } else {
          await win.startDragging();
        }
      } catch {
        // Browser fallback: nothing to drag outside the tab.
      }
    },
    [],
  );

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    import("@tauri-apps/api/event")
      .then(({ listen }) =>
        listen<SettingsTabId>(SETTINGS_OPEN_TAB_EVENT, (event) => {
          setActiveTab(event.payload);
        }),
      )
      .then((cleanup) => {
        unlisten = cleanup;
      })
      .catch(() => {});

    return () => {
      unlisten?.();
    };
  }, []);

  useEffect(() => {
    let unlistenClose: (() => void) | undefined;
    async function setupClose() {
      try {
        const { getCurrentWindow } = await import("@tauri-apps/api/window");
        const win = getCurrentWindow();
        unlistenClose = await win.onCloseRequested(async (event) => {
          console.log("SettingsWindow: onCloseRequested triggered");
          event.preventDefault();
          try {
            await win.hide();
            console.log("SettingsWindow: successfully hidden");
          } catch (hideErr) {
            console.error("SettingsWindow: failed to hide window:", hideErr);
          }
        });
      } catch (err) {
        console.error("Failed to setup settings window close interceptor:", err);
      }
    }
    setupClose();
    return () => {
      unlistenClose?.();
    };
  }, []);

  return (
    <div className="h-screen overflow-hidden rounded-[10px] bg-background text-foreground">
      <SettingsSurface
        key={activeTab ?? "appearance"}
        className="h-full"
        showCloseButton={false}
        titlebarInset={isMac}
        onHeaderMouseDown={handleHeaderMouseDown}
        initialTab={activeTab ?? "appearance"}
      />
      <Toaster position="bottom-center" richColors closeButton />
    </div>
  );
}
