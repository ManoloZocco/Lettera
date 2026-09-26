import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { FileText, X, Plus, Columns2, ArrowRightLeft, FolderOpen } from "lucide-react";
import { NEW_FILE, getFolderPath, joinPath, stripExtension } from "@/lib/path-utils";
import { renamePath, revealPath } from "@/lib/tauri";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { isGuestFile } from "@/lib/vault-selectors";
import { useCaseInsensitiveFs } from "@/hooks/useCaseInsensitiveFs";

/** Transparent 1×1 GIF used as drag image */
const TRANSPARENT_IMG = (() => {
  const img = new Image();
  img.src =
    "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  return img;
})();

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
  const tabs = useMemo(
    () =>
      pane.tabs.map(({ id, path, title, isUnsaved }) => ({
        id,
        path,
        title,
        isUnsaved,
      })),
    [pane.tabs],
  );
  const activePaneIndex = useAppStore((s) => s.activePaneIndex);
  const setActivePaneIndex = useAppStore((s) => s.setActivePaneIndex);
  const switchTabInPane = useAppStore((s) => s.switchTabInPane);
  const closeTab = useAppStore((s) => s.safeCloseTab);
  const reorderTabsInPane = useAppStore((s) => s.reorderTabsInPane);
  const newFile = useAppStore((s) => s.newFile);
  const moveTabToOtherPane = useAppStore((s) => s.moveTabToOtherPane);
  const openFileInPane = useAppStore((s) => s.openFileInPane);
  const updateActiveTabInPane = useAppStore((s) => s.updateActiveTabInPane);
  const vaultFolder = useAppStore((s) => s.settings.vaultFolder);
  const caseInsensitiveFs = useCaseInsensitiveFs();

  // Renaming state
  const [renamingTabId, setRenamingTabId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // Context menu
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; tabId: string } | null>(null);
  const ctxRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ index: number } | null>(null);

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

  useEffect(() => {
    if (renamingTabId && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [renamingTabId]);

  const handleRenameSubmit = async (tab: { id: string; path: string; title: string }) => {
    if (!newName.trim() || newName === tab.title || tab.path === NEW_FILE) {
      setRenamingTabId(null);
      return;
    }

    try {
      const dir = getFolderPath(tab.path);
      const ext = tab.path.includes(".") ? tab.path.split(".").pop() : "md";
      const cleanName = stripExtension(newName.trim());
      const newPath = joinPath(dir, `${cleanName}.${ext}`);

      await renamePath(tab.path, newPath);
      updateActiveTabInPane(
        paneIndex,
        { path: newPath, title: newName.trim() },
        { syncMatchingPath: true },
      );
    } catch (err) {
      console.error("Rename from split tab bar failed:", err);
    }

    setRenamingTabId(null);
  };

  const handleMiddleClick = useCallback(
    (e: React.MouseEvent, tabId: string) => {
      if (e.button === 1) {
        e.preventDefault();
        closeTab(tabId);
      }
    },
    [closeTab],
  );

  const handleDragStart = useCallback(
    (e: React.DragEvent, index: number) => {
      dragRef.current = { index };
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setDragImage(TRANSPARENT_IMG, 0, 0);
    },
    [],
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent, index: number) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      if (dragRef.current && dragRef.current.index !== index) {
        reorderTabsInPane(dragRef.current.index, index, paneIndex);
        dragRef.current.index = index;
      }
    },
    [paneIndex, reorderTabsInPane],
  );

  const handleDragEnd = useCallback(() => {
    dragRef.current = null;
  }, []);

  const otherPaneIdx = paneIndex === 0 ? 1 : 0;
  const handleOpenInOtherPane = useCallback(
    (tabId: string) => {
      const tab = pane.tabs.find((t) => t.id === tabId);
      if (!tab) return;

      // Unsaved tabs don't have a real filesystem path, so `openFileInPane`
      // cannot open them in the destination pane. Clone via `newFile()`.
      if (tab.path === NEW_FILE) {
        if (activePaneIndex !== otherPaneIdx) setActivePaneIndex(otherPaneIdx);
        newFile();
        useAppStore.getState().updateActiveTabInPane(otherPaneIdx, {
          content: tab.content,
          title: tab.title,
          isUnsaved: tab.isUnsaved,
          isCardMode: tab.isCardMode,
        });
        toast.success(t("split.openedInOtherPane"));
        return;
      }

      const store = useAppStore.getState();
      const otherPane = store.panes[otherPaneIdx];
      const alreadyOpen = otherPane.tabs.some((t) => t.path === tab.path);

      if (activePaneIndex !== otherPaneIdx) setActivePaneIndex(otherPaneIdx);
      void openFileInPane(tab.path, otherPaneIdx);
      toast.success(
        alreadyOpen
          ? t("split.alreadyOpenInOtherPane")
          : t("split.openedInOtherPane"),
      );
    },
    [activePaneIndex, newFile, openFileInPane, otherPaneIdx, pane.tabs, setActivePaneIndex, t],
  );

  if (pane.tabs.length === 0) return null;

  return (
    <div className="pane-tab-bar">
      {tabs.map((tab, index) => {
        const isActive = tab.id === pane.activeTabId;
        const isNew = tab.path === NEW_FILE;

        return (
          <div
            key={tab.id}
            draggable
            onDragStart={(e) => handleDragStart(e, index)}
            onDragOver={(e) => handleDragOver(e, index)}
            onDragEnd={handleDragEnd}
            onMouseDown={(e) => handleMiddleClick(e, tab.id)}
            onClick={() => {
              if (isActive && !isNew) {
                if (activePaneIndex !== paneIndex) setActivePaneIndex(paneIndex);
                setRenamingTabId(tab.id);
                setNewName(tab.title);
              } else {
                handleTabClick(tab.id);
              }
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              setCtxMenu({ x: e.clientX, y: e.clientY, tabId: tab.id });
            }}
            className={cn(
              "pane-tab group",
              isActive && "pane-tab-active",
            )}
            title={isNew ? t("editor.untitled") : tab.title}
          >
            <FileText
              size={12}
              className={cn(
                "shrink-0 opacity-50",
                isActive && "text-primary opacity-70",
              )}
            />
            {renamingTabId === tab.id ? (
              <input
                ref={inputRef}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onBlur={() => void handleRenameSubmit(tab)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void handleRenameSubmit(tab);
                  if (e.key === "Escape") setRenamingTabId(null);
                }}
                className="bg-background border border-primary/30 rounded px-1 py-0 w-full outline-hidden"
                onClick={(e) => e.stopPropagation()}
              />
            ) : (
              <span className="truncate">{isNew ? t("editor.untitled") : tab.title}</span>
            )}
            {caseInsensitiveFs !== null &&
              isGuestFile(vaultFolder, tab.path, caseInsensitiveFs) && (
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0 border border-foreground-secondary/40"
                  role="img"
                  title={t("settings.vaultData.guestFile")}
                  aria-label={t("settings.vaultData.guestFile")}
                />
              )}
            {tab.isUnsaved && (
              <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-foreground-secondary/30" />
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
              <X size={12} />
            </button>
          </div>
        );
      })}

      {/* New tab in this pane */}
      <button
        onClick={(e) => {
          e.currentTarget.blur();
          if (activePaneIndex !== paneIndex) setActivePaneIndex(paneIndex);
          newFile();
        }}
        className="pane-tab-new"
        aria-label={t("tabs.newTab")}
        title={t("tabs.newTab")}
      >
        <Plus size={14} />
      </button>

      {/* Pane tab context menu */}
      {ctxMenu && (
        <div
          ref={ctxRef}
          className="fixed z-[100] min-w-[170px] rounded-lg border border-border bg-background shadow-xl py-1 text-xs text-foreground"
          style={{ top: ctxMenu.y, left: ctxMenu.x }}
        >
          {(() => {
            const ctxTab = tabs.find((t) => t.id === ctxMenu.tabId);
            return ctxTab && ctxTab.path !== NEW_FILE ? (
              <button
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-foreground/5 transition-colors"
                onClick={() => {
                  void revealPath(ctxTab.path);
                  setCtxMenu(null);
                }}
              >
                <FolderOpen size={13} className="text-muted-foreground/60" />
                {t("sidebar.contextMenu.reveal", "Mostra nel Finder")}
              </button>
            ) : null;
          })()}
          <button
            className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-foreground/5 transition-colors"
            onClick={() => {
              handleOpenInOtherPane(ctxMenu.tabId);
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
