import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { PanelLeft } from "lucide-react";

interface TitlebarActionsProps {
  side: "left" | "right";
}

export function TitlebarActions({ side }: TitlebarActionsProps) {
  const { t } = useTranslation();
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);

  return (
    <div
      className={`flex items-center gap-0.5 ${side === "left" ? "pl-2" : "pr-2"}`}
      style={{ WebkitAppRegion: "no-drag" }}
    >
      <button
        onClick={toggleSidebar}
        className="p-1.5 rounded-md hover:bg-foreground/10 transition-colors text-muted-foreground hover:text-foreground"
        aria-label={t("titlebar.toggleSidebar")}
      >
        <PanelLeft size={16} />
      </button>
    </div>
  );
}
