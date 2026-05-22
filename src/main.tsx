import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import { MotionConfig } from "framer-motion";
import App from "./App";
import { useAppStore } from "./stores/app-store";
import { perfMonitor } from "./lib/debug/perf-monitor";
import "./styles/globals.css";

perfMonitor.mark("lettera:bootstrap-start");

function Root() {
  const [initialized, setInitialized] = useState(false);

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
        if (label === "main") {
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
      } finally {
        if (!disposed) {
          perfMonitor.mark("lettera:root-initialized");
          perfMonitor.measure("lettera:bootstrap-to-root", "lettera:bootstrap-start", "lettera:root-initialized");
          setInitialized(true);
        }
      }
    }
    init();
    return () => {
      disposed = true;
      unlistenMenu?.();
    };
  }, []);

  if (!initialized) return null;

  return <App />;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <MotionConfig reducedMotion="user">
      <Root />
    </MotionConfig>
  </React.StrictMode>
);
