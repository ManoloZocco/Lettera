import { useAppStore } from "@/stores/app-store";
import { PanelLeft, Settings } from "lucide-react";

interface TitlebarActionsProps {
  side: "left" | "right";
}

export function TitlebarActions({ side }: TitlebarActionsProps) {
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);

  return (
    <div
      className={`flex items-center gap-0.5 ${side === "left" ? "pl-2" : "pr-2"}`}
      style={{ WebkitAppRegion: "no-drag" }}
    >
      <button
        onClick={toggleSidebar}
        className="p-1.5 rounded-md hover:bg-foreground/10 transition-colors text-foreground-secondary hover:text-foreground"
        aria-label="Toggle sidebar"
      >
        <PanelLeft size={16} />
      </button>
      <button
        onClick={() => setSettingsOpen(true)}
        className="p-1.5 rounded-md hover:bg-foreground/10 transition-colors text-foreground-secondary hover:text-foreground"
        aria-label="Settings"
      >
        <Settings size={16} />
      </button>
    </div>
  );
}
