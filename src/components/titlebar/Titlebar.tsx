import { useCallback } from "react";
import { usePlatform } from "@/hooks/usePlatform";
import { WindowControls } from "./WindowControls";
import { DocumentTitle } from "./DocumentTitle";
import { TitlebarActions } from "./TitlebarActions";

export function Titlebar() {
  const platform = usePlatform();
  const isMac = platform === "macos";

  const handleMouseDown = useCallback(
    async (e: React.MouseEvent<HTMLDivElement>) => {
      // Don't drag when clicking interactive elements (buttons, inputs, links)
      const target = e.target as HTMLElement;
      if (target.closest("button, a, input, select, [role='button']")) return;
      if (e.buttons !== 1) return; // Left button only

      try {
        const { getCurrentWindow } = await import("@tauri-apps/api/window");
        const win = getCurrentWindow();
        if (e.detail === 2) {
          await win.toggleMaximize();
        } else {
          await win.startDragging();
        }
      } catch {
        // Dev mode fallback
      }
    },
    [],
  );

  return (
    <div
      className="titlebar-container flex items-center h-titlebar border-b border-border select-none shrink-0"
      style={{
        backgroundColor: "var(--sidebar)",
        /* On macOS, let clicks pass through to native traffic lights underneath.
           Child elements opt back in with pointer-events: auto. */
        pointerEvents: isMac ? "none" : undefined,
      }}
    >
      {isMac ? (
        <>
          {/* 70px reserved for native traffic lights — no element here, clicks pass through */}
          <div className="w-[70px] shrink-0" />
          {/* Drag region: covers everything after the traffic lights */}
          <div
            onMouseDown={handleMouseDown}
            className="flex-1 flex items-center"
            style={{ pointerEvents: "auto" }}
          >
            <TitlebarActions side="left" />
            <div className="flex-1 flex justify-center">
              <DocumentTitle />
            </div>
            <div className="w-[70px] shrink-0" /> {/* Balance right side */}
          </div>
        </>
      ) : (
        <div onMouseDown={handleMouseDown} className="flex-1 flex items-center">
          <TitlebarActions side="left" />
          <div className="flex-1 flex justify-center">
            <DocumentTitle />
          </div>
          <WindowControls />
        </div>
      )}
    </div>
  );
}
