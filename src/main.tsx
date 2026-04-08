import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import SettingsWindow from "./SettingsWindow";
import { useAppStore } from "./stores/app-store";
import "./styles/globals.css";

// Initialize debug bridge in dev mode only (tree-shaken in production)
if (import.meta.env.DEV) {
  import("./lib/debug/debug-bridge").then((m) => m.initDebugBridge());
}

function Root() {
  const [initialized, setInitialized] = useState(false);
  const windowLabel = useAppStore((s) => s.windowLabel);

  useEffect(() => {
    async function init() {
      try {
        const { getCurrentWindow } = await import("@tauri-apps/api/window");
        const label = getCurrentWindow().label;
        useAppStore.setState({ windowLabel: label });
      } catch (err) {
        console.error("Failed to get window label:", err);
      } finally {
        setInitialized(true);
      }
    }
    init();
  }, []);

  if (!initialized) return null;

  if (windowLabel === "settings") {
    return <SettingsWindow />;
  }

  return <App />;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
);
