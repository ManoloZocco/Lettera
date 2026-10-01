import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

/**
 * Window controls for Windows only.
 * On macOS, native traffic lights are used via titleBarStyle: "Overlay" in tauri.conf.json.
 */
export function WindowControls() {
  const { t } = useTranslation();
  const [maximized, setMaximized] = useState(false);

  // The middle button reads "Restore" while the window is maximized.
  useEffect(() => {
    let cancelled = false;
    let unlisten: (() => void) | undefined;
    (async () => {
      try {
        const { getCurrentWindow } = await import("@tauri-apps/api/window");
        const win = getCurrentWindow();
        const sync = async () => {
          const value = await win.isMaximized();
          if (!cancelled) setMaximized(value);
        };
        await sync();
        const off = await win.onResized(() => void sync());
        if (cancelled) off();
        else unlisten = off;
      } catch {
        // Dev mode fallback
      }
    })();
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);

  const handleAction = async (action: "close" | "minimize" | "maximize") => {
    try {
      const { getCurrentWindow } = await import("@tauri-apps/api/window");
      const win = getCurrentWindow();
      if (action === "close") await win.close();
      else if (action === "minimize") await win.minimize();
      else await win.toggleMaximize();
    } catch {
      // Dev mode fallback
    }
  };

  return (
    <div
      className="flex items-center h-full"
      style={{ WebkitAppRegion: "no-drag" }}
    >
      <button
        onClick={() => handleAction("minimize")}
        className="h-full w-[46px] flex items-center justify-center hover:bg-foreground/10 transition-colors"
        aria-label={t("window.minimize")}
      >
        <svg width="10" height="1" viewBox="0 0 10 1">
          <rect
            width="10"
            height="1"
            fill="currentColor"
            className="text-foreground"
          />
        </svg>
      </button>
      <button
        onClick={() => handleAction("maximize")}
        className="h-full w-[46px] flex items-center justify-center hover:bg-foreground/10 transition-colors"
        aria-label={maximized ? t("window.restore") : t("window.maximize")}
      >
        <svg width="10" height="10" viewBox="0 0 10 10">
          <rect
            x="0.5"
            y="0.5"
            width="9"
            height="9"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            className="text-foreground"
          />
        </svg>
      </button>
      <button
        onClick={() => handleAction("close")}
        className="h-full w-[46px] flex items-center justify-center hover:bg-[#c42b1c] hover:text-white transition-colors"
        aria-label={t("window.close")}
      >
        <svg width="10" height="10" viewBox="0 0 10 10">
          <path
            d="M1 1L9 9M9 1L1 9"
            stroke="currentColor"
            strokeWidth="1.2"
            className="text-foreground"
          />
        </svg>
      </button>
    </div>
  );
}
