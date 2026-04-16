import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronRight, Clock } from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { getFileName } from "@/lib/path-utils";
import { cn } from "@/lib/utils";

const MAX_RECENT = 6;

export function RecentSection() {
  const { t } = useTranslation();
  const recentFiles = useAppStore((s) => s.settings.recentFiles);
  const openFile = useAppStore((s) => s.openFile);
  const currentFile = useAppStore((s) => s.currentFile);
  const [expanded, setExpanded] = useState(true);

  if (!recentFiles || recentFiles.length === 0) return null;

  const items = recentFiles.slice(0, MAX_RECENT);

  return (
    <div className="px-2 mb-3 shrink-0">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex items-center gap-1 w-full px-1 mb-1 text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-wider hover:text-muted-foreground transition-colors"
      >
        <ChevronRight
          size={10}
          className={cn(
            "shrink-0 transition-transform duration-150",
            expanded && "rotate-90",
          )}
        />
        <Clock size={10} />
        <span>{t("sidebar.recent.title", "Recent")}</span>
      </button>

      {expanded && (
        <div className="space-y-0.5">
          {items.map((recent) => (
            <button
              key={recent.path}
              type="button"
              onClick={() => openFile(recent.path)}
              title={recent.path}
              className={cn(
                "w-full px-2 py-1 rounded-md text-[11px] transition-colors text-left truncate block",
                currentFile === recent.path
                  ? "bg-primary/10 text-primary font-medium"
                  : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
              )}
            >
              {recent.name || getFileName(recent.path)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
