import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { PanelLeft, Columns2 } from "lucide-react";
import { MarkdownIcon } from "@/components/icons/MarkdownIcon";
import { cn } from "@/lib/utils";
import { markdownPreviewStatus, toggleMarkdownPreview } from "@/lib/markdown-preview";
import { Button } from "@/components/ui/Button";

interface TitlebarActionsProps {
  side: "left" | "right";
}

export function TitlebarActions({ side }: TitlebarActionsProps) {
  const { t } = useTranslation();
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const sidebarOpen = useAppStore((s) => s.sidebarOpen);
  const toggleSplit = useAppStore((s) => s.toggleSplit);
  const splitMode = useAppStore((s) => s.splitMode);
  const hasOpenTabs = useAppStore((s) => s.tabs.length > 0);
  const isSplit = splitMode !== "none";
  const previewStatus = useAppStore((s) => markdownPreviewStatus(s));
  const isPreviewing = previewStatus === "active";

  return (
    <div
      className={`flex items-center gap-0.5 ${side === "left" ? "pl-2" : "pr-2"}`}
      style={{ WebkitAppRegion: "no-drag" } as React.CSSProperties}
    >
      <Button variant="ghost" size="icon"
        onClick={toggleSidebar}
        aria-expanded={sidebarOpen}
        aria-label={t("titlebar.toggleSidebar")}
      >
        <PanelLeft size={16} aria-hidden="true" />
      </Button>
      {hasOpenTabs && (
        <button
          onClick={toggleSplit}
          aria-pressed={isSplit}
          className={cn(
            "p-1.5 rounded-md transition-colors",
            isSplit
              ? "text-primary bg-primary/10 hover:bg-primary/15"
              : "text-muted-foreground hover:text-foreground hover:bg-foreground/10",
          )}
          aria-label={t("keybindings.action.view.splitToggle")}
          title={t("keybindings.action.view.splitToggle")}
        >
          <Columns2 size={16} aria-hidden="true" />
        </button>
      )}
      {previewStatus !== "none" && (
        <button
          onClick={() => void toggleMarkdownPreview()}
          aria-pressed={isPreviewing}
          className={cn(
            "p-1.5 rounded-md transition-colors",
            isPreviewing
              ? "text-primary bg-primary/10 hover:bg-primary/15"
              : "text-muted-foreground hover:text-foreground hover:bg-foreground/10",
          )}
          aria-label={t("keybindings.action.view.markdownPreview")}
          title={t("keybindings.action.view.markdownPreview")}
        >
          <MarkdownIcon size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
