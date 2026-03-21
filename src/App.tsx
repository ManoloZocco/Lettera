import { useEffect, useRef } from "react";
import { useTheme } from "@/hooks/useTheme";
import { useCloseGuard } from "@/hooks/useCloseGuard";
import { useAppStore } from "@/stores/app-store";
import { loadSettings, saveSettings } from "@/lib/tauri";
import { cn } from "@/lib/utils";
import { Titlebar } from "@/components/titlebar/Titlebar";
import { Sidebar } from "@/components/sidebar/Sidebar";
import { StartScreen } from "@/components/start-screen/StartScreen";
import { EditorCanvas } from "@/components/editor/EditorCanvas";
import { SettingsDialog } from "@/components/settings/SettingsDialog";
import { ShortcutsPanel } from "@/components/editor/ShortcutsPanel";

export default function App() {
  // Initialize theme system
  useTheme();

  // Guard against closing with unsaved changes
  useCloseGuard();

  const settingsLoadedRef = useRef(false);

  // Load persisted settings on startup
  useEffect(() => {
    loadSettings()
      .then((saved) => {
        useAppStore.getState().loadSettings(saved);
        settingsLoadedRef.current = true;
      })
      .catch((err) => console.error("Failed to load settings:", err));
  }, []);

  // Auto-save settings whenever they change (debounced, skips initial load)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const unsub = useAppStore.subscribe(
      (state) => state.settings,
      (settings) => {
        if (!settingsLoadedRef.current) return;
        clearTimeout(timer);
        timer = setTimeout(() => {
          saveSettings(settings).catch((err) =>
            console.error("Failed to save settings:", err)
          );
        }, 500);
      }
    );
    return () => {
      clearTimeout(timer);
      unsub();
    };
  }, []);

  const tabCount = useAppStore((s) => s.tabs.length);
  const skipStartScreen = useAppStore((s) => s.settings.skipStartScreen);
  const typewriterMode = useAppStore((s) => s.typewriterMode);
  const focusMode = useAppStore((s) => s.focusMode);
  const distractionFree = useAppStore((s) => s.distractionFree);
  const newFile = useAppStore((s) => s.newFile);

  // When skipStartScreen is enabled and no tabs exist, create one
  useEffect(() => {
    if (skipStartScreen && tabCount === 0) {
      newFile();
    }
  }, [skipStartScreen, tabCount, newFile]);

  const showEditor = tabCount > 0;

  return (
    <div className={cn(
        "flex flex-col h-screen overflow-hidden bg-background",
        typewriterMode && "typewriter-mode",
        focusMode && "focus-mode",
        distractionFree && "distraction-free",
      )}>
      <Titlebar />

      <div className="flex flex-1 min-h-0">
        <Sidebar />

        <main className="flex-1 flex flex-col min-w-0" style={{ backgroundColor: "var(--bg-primary)" }}>
          {showEditor ? <EditorCanvas /> : <StartScreen />}
        </main>
      </div>

      <SettingsDialog />
      <ShortcutsPanel />
    </div>
  );
}
