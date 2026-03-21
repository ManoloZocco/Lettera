import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Platform } from "@/hooks/usePlatform";

interface WindowControlsProps {
  platform: Platform;
}

export function WindowControls({ platform }: WindowControlsProps) {
  if (platform === "macos") {
    return <MacControls />;
  }
  return <WindowsControls />;
}

function MacControls() {
  const [hovered, setHovered] = useState(false);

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

  const buttons = [
    { color: "bg-[#FF5F57]", hoverIcon: "×", action: "close" as const },
    { color: "bg-[#FEBC2E]", hoverIcon: "−", action: "minimize" as const },
    { color: "bg-[#28C840]", hoverIcon: "⤢", action: "maximize" as const },
  ];

  return (
    <div
      className="flex items-center gap-2 pl-3 pr-2"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ WebkitAppRegion: "no-drag" }}
    >
      {buttons.map((btn) => (
        <button
          key={btn.action}
          onClick={() => handleAction(btn.action)}
          className={`w-3 h-3 rounded-full ${btn.color} flex items-center justify-center text-[8px] font-bold leading-none text-black/60 transition-colors hover:brightness-90`}
        >
          {hovered ? btn.hoverIcon : ""}
        </button>
      ))}
    </div>
  );
}

function WindowsControls() {
  const { t } = useTranslation();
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
        aria-label={t("window.maximize")}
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
