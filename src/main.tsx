import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import { LazyMotion, MotionConfig, loadMotionFeatures } from "@/lib/motion";
import App from "./App";
import { useAppStore } from "./stores/app-store";
import { perfMonitor } from "./lib/debug/perf-monitor";
import { MAIN_WINDOW_LABEL, isSettingsWindow } from "./lib/settings-window";
import { isTauriDesktop } from "./lib/tauri";
import "./styles/globals.css";

perfMonitor.mark("lettera:bootstrap-start");

// Block the native WebView context menu (Reload / Share / Inspect Element).
// Custom React context menus are DOM-rendered and unaffected.
document.addEventListener("contextmenu", (e) => e.preventDefault(), { capture: true });

function Root() {
  const isSettings = isSettingsWindow(null, typeof window !== "undefined" ? window.location.search : "");
  const [initialized, setInitialized] = useState(!isSettings);

  useEffect(() => {
    let unlistenMenu: (() => void) | undefined;
    let disposed = false;
    let debugBridgeStarted = false;

    async function init() {
      // In a browser (the website's demo, or vite without Tauri) there is no
      // Tauri window to ask for its label: the store keeps the main window's.
      if (!isTauriDesktop()) {
        setInitialized(true);
        return;
      }
      try {
        const { getCurrentWindow } = await import("@tauri-apps/api/window");
        if (disposed) return;
        const label = getCurrentWindow().label;
        useAppStore.setState({ windowLabel: label });

        if (isSettings) {
          perfMonitor.mark("lettera:root-initialized");
          perfMonitor.measure("lettera:bootstrap-to-root", "lettera:bootstrap-start", "lettera:root-initialized");
          setInitialized(true);
          return;
        }

        if (label === MAIN_WINDOW_LABEL) {
          if (import.meta.env.DEV && !debugBridgeStarted) {
            const { initDebugBridge } = await import("./lib/debug/debug-bridge");
            if (disposed) return;
            initDebugBridge();
            debugBridgeStarted = true;
          }
          const { initMenuBridge } = await import("./lib/menu-bridge");
          const cleanup = await initMenuBridge();
          if (disposed) {
            cleanup();
            return;
          }
          unlistenMenu = cleanup;
        }
      } catch (err) {
        console.error("Failed to get window label:", err);
      }
    }

    if (!isSettings) {
      perfMonitor.mark("lettera:root-initialized");
      perfMonitor.measure("lettera:bootstrap-to-root", "lettera:bootstrap-start", "lettera:root-initialized");
    }

    init();
    return () => {
      disposed = true;
      unlistenMenu?.();
    };
  }, [isSettings]);

  if (!initialized) return null;

  return <App />;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <LazyMotion features={loadMotionFeatures}>
      <MotionConfig reducedMotion="user">
        <Root />
      </MotionConfig>
    </LazyMotion>
  </React.StrictMode>
);
