import { useCallback, useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { FileText, X, Plus, Columns2, ArrowRightLeft } from "lucide-react";
import { NEW_FILE } from "@/lib/path-utils";
import { cn } from "@/lib/utils";

interface PaneTabBarProps {
  paneIndex: 0 | 1;
}

/**
 * Mini tab bar rendered inside each split pane.
 * Always shown in split mode so the user sees which file each pane has.
 */
export function PaneTabBar({ paneIndex }: PaneTabBarProps) {
  const { t } = useTranslation();
  const pane = useAppStore((s) => s.panes[paneIndex]);
  const activePaneIndex = useAppStore((s) => s.activePaneIndex);
  const setActivePaneIndex = useAppStore((s) => s.setActivePaneIndex);
  const switchTabInPane = useAppStore((s) => s.switchTabInPane);
  const closeTab = useAppStore((s) => s.safeCloseTab);
  const newFile = useAppStore((s) => s.newFile);
  const moveTabToOtherPane = useAppStore((s) => s.moveTabToOtherPane);
  const openFileInPane = useAppStore((s) => s.openFileInPane);

  // Context menu
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; tabId: string } | null>(null);
  const ctxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ctxMenu) return;
    const handler = (e: MouseEvent) => {
      if (!ctxRef.current?.contains(e.target as Node)) setCtxMenu(null);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [ctxMenu]);

  const handleTabClick = useCallback(
    (tabId: string) => {
      // Only set active pane if switching to a different pane — calling
      // setActivePaneIndex on the already-active pane emits an intermediate
      // Zustand state with the old activeTabId, causing a visual glitch
      // where the previous tab briefly appears selected.
      if (activePaneIndex !== paneIndex) setActivePaneIndex(paneIndex);
      switchTabInPane(tabId, paneIndex);
    },
    [paneIndex, activePaneIndex, setActivePaneIndex, switchTabInPane],
  );

  if (pane.tabs.length === 0) return null;

  const otherPaneIdx = paneIndex === 0 ? 1 : 0;

  return (
    <div className="pane-tab-bar">
      {pane.tabs.map((tab) => {
        const isActive = tab.id === pane.activeTabId;
        const isNew = tab.path === NEW_FILE;

        return (
          <div
            key={tab.id}
            onClick={() => handleTabClick(tab.id)}
            onContextMenu={(e) => {
              e.preventDefault();
              setCtxMenu({ x: e.clientX, y: e.clientY, tabId: tab.id });
            }}
            className={cn(
              "pane-tab",
              isActive && "pane-tab-active",
            )}
          >
            <FileText size={10} className="shrink-0 opacity-50" />
            <span className="truncate">{isNew ? t("editor.untitled") : tab.title}</span>
            {tab.isUnsaved && (
              <span className="w-1 h-1 rounded-full bg-foreground/30 shrink-0" />
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (activePaneIndex !== paneIndex) setActivePaneIndex(paneIndex);
                closeTab(tab.id);
              }}
              className="pane-tab-close"
              aria-label={t("tabs.closeTab", { title: tab.title })}
            >
              <X size={10} />
            </button>
          </div>
        );
      })}

      {/* New tab in this pane */}
      <button
        onClick={() => {
          if (activePaneIndex !== paneIndex) setActivePaneIndex(paneIndex);
          newFile();
        }}
        className="pane-tab-new"
        aria-label={t("tabs.newTab")}
        title={t("tabs.newTab")}
      >
        <Plus size={11} />
      </button>

      {/* Pane tab context menu */}
      {ctxMenu && (
        <div
          ref={ctxRef}
          className="fixed z-[100] min-w-[170px] rounded-lg border border-border bg-background shadow-xl py-1 text-xs text-foreground"
          style={{ top: ctxMenu.y, left: ctxMenu.x }}
        >
          <button
            className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-foreground/5 transition-colors"
            onClick={() => {
              const tab = pane.tabs.find((t) => t.id === ctxMenu.tabId);
              if (tab && tab.path !== NEW_FILE) {
                openFileInPane(tab.path, otherPaneIdx);
              }
              setCtxMenu(null);
            }}
          >
            <Columns2 size={13} className="text-muted-foreground/60" />
            {t("split.openInOtherPane")}
          </button>
          <button
            className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-foreground/5 transition-colors"
            onClick={() => {
              if (activePaneIndex !== paneIndex) setActivePaneIndex(paneIndex);
              moveTabToOtherPane(ctxMenu.tabId);
              setCtxMenu(null);
            }}
          >
            <ArrowRightLeft size={13} className="text-muted-foreground/60" />
            {t("split.moveToOtherPane")}
          </button>
          <div className="h-px bg-border my-1" />
          <button
            className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-foreground/5 transition-colors text-red-400"
            onClick={() => {
              if (activePaneIndex !== paneIndex) setActivePaneIndex(paneIndex);
              closeTab(ctxMenu.tabId);
              setCtxMenu(null);
            }}
          >
            <X size={13} />
            {t("tabs.close", "Chiudi tab")}
          </button>
        </div>
      )}
    </div>
  );
}
