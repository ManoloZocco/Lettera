import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import { MotionConfig } from "framer-motion";
import App from "./App";
import { useAppStore } from "./stores/app-store";
import { perfMonitor } from "./lib/debug/perf-monitor";
import { MAIN_WINDOW_LABEL, isSettingsWindow } from "./lib/settings-window";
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

function render() {
  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <MotionConfig reducedMotion="user">
        <Root />
      </MotionConfig>
    </React.StrictMode>
  );
}

// The demo build for the website answers Tauri's commands in the browser:
// its backend has to be in place before the app asks for anything.
if (import.meta.env.MODE === "demo") void import("./demo/setup").then(render);
else render();
