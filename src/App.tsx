import { useTheme } from "@/hooks/useTheme";
import { useAppStore } from "@/stores/app-store";
import { Titlebar } from "@/components/titlebar/Titlebar";
import { Sidebar } from "@/components/sidebar/Sidebar";
import { StartScreen } from "@/components/start-screen/StartScreen";
import { EditorCanvas } from "@/components/editor/EditorCanvas";
import { SettingsDialog } from "@/components/settings/SettingsDialog";

export default function App() {
  // Initialize theme system
  useTheme();

  const currentFile = useAppStore((s) => s.currentFile);
  const skipStartScreen = useAppStore((s) => s.settings.skipStartScreen);

  const showEditor = currentFile !== null || skipStartScreen;

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-background">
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
