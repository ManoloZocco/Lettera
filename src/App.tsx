import { useEffect } from "react";
import { useTheme } from "@/hooks/useTheme";
import { useCloseGuard } from "@/hooks/useCloseGuard";
import { useAppStore } from "@/stores/app-store";
import { loadSettings, saveSettings } from "@/lib/tauri";
import { Titlebar } from "@/components/titlebar/Titlebar";
import { Sidebar } from "@/components/sidebar/Sidebar";
import { StartScreen } from "@/components/start-screen/StartScreen";
import { EditorCanvas } from "@/components/editor/EditorCanvas";
import { SettingsDialog } from "@/components/settings/SettingsDialog";

export default function App() {
  // Initialize theme system
  useTheme();

  // Guard against closing with unsaved changes
  useCloseGuard();

  // Load persisted settings on startup
  useEffect(() => {
    loadSettings()
      .then((saved) => useAppStore.getState().loadSettings(saved))
      .catch((err) => console.error("Failed to load settings:", err));
  }, []);

  // Auto-save settings whenever they change
  useEffect(() => {
    const unsub = useAppStore.subscribe(
      (state) => state.settings,
      (settings) => {
        saveSettings(settings).catch((err) =>
          console.error("Failed to save settings:", err)
        );
      }
    );
    return unsub;
  }, []);

  const currentFile = useAppStore((s) => s.currentFile);
  const skipStartScreen = useAppStore((s) => s.settings.skipStartScreen);
  const typewriterMode = useAppStore((s) => s.typewriterMode);
  const focusMode = useAppStore((s) => s.focusMode);
  const distractionFree = useAppStore((s) => s.distractionFree);

  const showEditor = currentFile !== null || skipStartScreen;

  const rootClasses = [
    "flex flex-col h-screen overflow-hidden bg-background",
    typewriterMode && "typewriter-mode",
    focusMode && "focus-mode",
    distractionFree && "distraction-free",
  ].filter(Boolean).join(" ");

  return (
    <div className={rootClasses}>
      <Titlebar />

      <div className="flex flex-1 min-h-0">
        <Sidebar />

        <main className="flex-1 flex flex-col min-w-0" style={{ backgroundColor: "var(--bg-primary)" }}>
          {showEditor ? <EditorCanvas /> : <StartScreen />}
        </main>
      </div>

      <SettingsDialog />
    </div>
  );
}
