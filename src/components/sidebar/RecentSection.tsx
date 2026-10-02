import { useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { ChevronRight, Clock, FolderOpen } from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { getFileName } from "@/lib/path-utils";
import { revealPath } from "@/lib/tauri";
import { cn } from "@/lib/utils";
import { usePlatform } from "@/hooks/usePlatform";
import { revealLabelKey } from "@/lib/platform";
import { PointContextMenu } from "@/components/ui/PointContextMenu";

const MAX_RECENT = 6;

export function RecentSection() {
  const { t } = useTranslation();
  const recentFiles = useAppStore((s) => s.settings.recentFiles);
  const openFile = useAppStore((s) => s.openFile);
  const currentFile = useAppStore((s) => s.currentFile);
  const [expanded, setExpanded] = useState(true);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; path: string } | null>(null);
  const platform = usePlatform();

  const handleContextMenu = useCallback((e: React.MouseEvent, path: string) => {
    e.preventDefault();
    setCtxMenu({ x: e.clientX, y: e.clientY, path });
  }, []);

  if (!recentFiles || recentFiles.length === 0) return null;

  const items = recentFiles.slice(0, MAX_RECENT);

  return (
    <div className="px-2 mb-3 shrink-0">
      <h2 className="mb-1">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-1 w-full min-h-6 px-1 text-caption font-semibold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors"
        >
          <ChevronRight
            size={10}
            aria-hidden="true"
            className={cn(
              "shrink-0 transition-transform duration-150",
              expanded && "rotate-90",
            )}
          />
          <Clock size={10} aria-hidden="true" />
          <span>{t("sidebar.recent.title", "Recent")}</span>
        </button>
      </h2>

      {expanded && (
        <div className="space-y-0.5">
          {items.map((recent) => (
            <button
              key={recent.path}
              type="button"
              onClick={() => openFile(recent.path)}
              onContextMenu={(e) => handleContextMenu(e, recent.path)}
              aria-current={currentFile === recent.path ? "true" : undefined}
              title={recent.path}
              className={cn(
                "w-full px-2 py-1 rounded-md text-caption transition-colors text-left truncate block",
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

      {ctxMenu && (
        <PointContextMenu
          x={ctxMenu.x}
          y={ctxMenu.y}
          label={t("sidebar.contextMenu.label")}
          onClose={() => setCtxMenu(null)}
          items={[
            {
              key: "reveal",
              label: t(revealLabelKey(platform)),
              icon: <FolderOpen size={13} aria-hidden="true" className="text-muted-foreground/60" />,
              onSelect: () => {
                void revealPath(ctxMenu.path);
                setCtxMenu(null);
              },
            },
          ]}
        />
      )}
    </div>
  );
}
