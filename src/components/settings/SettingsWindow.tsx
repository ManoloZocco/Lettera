import { useCallback, useEffect, useState } from "react";
import { Toaster } from "sonner";
import { usePlatform } from "@/hooks/usePlatform";
import { SettingsSurface } from "./SettingsSurface";
import { SETTINGS_OPEN_TAB_EVENT, getSettingsWindowInitialTab } from "@/lib/settings-window";
import type { SettingsTabId } from "./SettingsTabs";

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

  return (
    <div className="h-screen overflow-hidden rounded-[18px] border border-border bg-background text-foreground">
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
