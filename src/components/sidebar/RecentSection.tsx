import { useState, useRef, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { ChevronRight, Clock, FolderOpen } from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { getFileName } from "@/lib/path-utils";
import { revealPath } from "@/lib/tauri";
import { cn } from "@/lib/utils";

const MAX_RECENT = 6;

export function RecentSection() {
  const { t } = useTranslation();
  const recentFiles = useAppStore((s) => s.settings.recentFiles);
  const openFile = useAppStore((s) => s.openFile);
  const currentFile = useAppStore((s) => s.currentFile);
  const [expanded, setExpanded] = useState(true);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; path: string } | null>(null);
  const ctxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ctxMenu) return;
    const handler = (e: MouseEvent) => {
      if (!ctxRef.current?.contains(e.target as Node)) setCtxMenu(null);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [ctxMenu]);

  const handleContextMenu = useCallback((e: React.MouseEvent, path: string) => {
    e.preventDefault();
    setCtxMenu({ x: e.clientX, y: e.clientY, path });
  }, []);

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
              onContextMenu={(e) => handleContextMenu(e, recent.path)}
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

      {ctxMenu && (
        <div
          ref={ctxRef}
          className="fixed z-[100] min-w-[180px] rounded-lg border border-border bg-background shadow-xl py-1 text-xs text-foreground"
          style={{ top: ctxMenu.y, left: ctxMenu.x }}
        >
          <button
            className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-foreground/5 transition-colors"
            onClick={() => {
              void revealPath(ctxMenu.path);
              setCtxMenu(null);
            }}
          >
            <FolderOpen size={13} className="text-muted-foreground/60" />
            {t("sidebar.contextMenu.reveal", "Mostra nel Finder")}
          </button>
        </div>
      )}
    </div>
  );
}
