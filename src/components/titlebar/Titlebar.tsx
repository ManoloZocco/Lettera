import { useCallback, useRef, useMemo, useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { usePlatform } from "@/hooks/usePlatform";
import { useAppStore } from "@/stores/app-store";
import { WindowControls } from "./WindowControls";
import { TitlebarActions } from "./TitlebarActions";
import { DocumentTitle } from "./DocumentTitle";
import { FileText, X, Plus, Settings, Columns2, FolderOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { NEW_FILE, getFolderPath, joinPath, stripExtension } from "@/lib/path-utils";
import { renamePath, revealPath } from "@/lib/tauri";
import { openSettingsWindow } from "@/lib/settings-window";
import { toast } from "sonner";

/** Transparent 1×1 GIF used as drag image */
const TRANSPARENT_IMG = (() => {
  const img = new Image();
  img.src =
    "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  return img;
})();

export function Titlebar() {
  const { t } = useTranslation();
  const platform = usePlatform();
  const isMac = platform === "macos";

  // ── Renaming state ─────────────────────────────────────
  const [renamingTabId, setRenamingTabId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // ── Tab state ──────────────────────────────────────────
  const rawTabs = useAppStore((s) => s.tabs);
  const tabs = useMemo(
    () =>
      rawTabs.map(({ id, path, title, isUnsaved }) => ({
        id,
        path,
        title,
        isUnsaved,
      })),
    [rawTabs],
  );
  const activeTabId = useAppStore((s) => s.activeTabId);
  const switchTab = useAppStore((s) => s.switchTab);
  const closeTab = useAppStore((s) => s.safeCloseTab);
  const reorderTabs = useAppStore((s) => s.reorderTabs);
  const newFile = useAppStore((s) => s.newFile);
  const splitMode = useAppStore((s) => s.splitMode);
  const openFileInPane = useAppStore((s) => s.openFileInPane);

  const handleOpenInOtherPane = useCallback(
    (tabId: string) => {
      const tab = rawTabs.find((t) => t.id === tabId);
      if (!tab || tab.path === NEW_FILE) return;

      const store = useAppStore.getState();
      const otherPane = store.activePaneIndex === 0 ? 1 : 0;
      const otherPaneTabs = store.panes[otherPane].tabs;
      const alreadyOpen = otherPaneTabs.some((t) => t.path === tab.path);

      if (store.splitMode === "none") store.toggleSplit();
      if (store.activePaneIndex !== otherPane) store.setActivePaneIndex(otherPane);
      void openFileInPane(tab.path, otherPane);
      toast.success(
        alreadyOpen
          ? t("split.alreadyOpenInOtherPane")
          : t("split.openedInOtherPane"),
      );
    },
    [openFileInPane, rawTabs, t],
  );

  const hasOpenTabs = tabs.length > 0;

  // ── Context menu state ─────────────────────────────────
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; tabId: string } | null>(null);
  const ctxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!contextMenu) return;
    const handler = (e: MouseEvent) => {
      if (!ctxRef.current?.contains(e.target as Node)) setContextMenu(null);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [contextMenu]);

  const handleContextMenu = useCallback((e: React.MouseEvent, tabId: string) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, tabId });
  }, []);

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
      const cleanName = stripExtension(newName);
      const newPath = joinPath(dir, `${cleanName}.${ext}`);
      
      await renamePath(tab.path, newPath);
      // Update store
      useAppStore.setState((s) => ({
        tabs: s.tabs.map((t) => 
          t.id === tab.id ? { ...t, path: newPath, title: newName } : t
        ),
        currentFile: s.activeTabId === tab.id ? newPath : s.currentFile,
        documentTitle: s.activeTabId === tab.id ? newName : s.documentTitle,
      }));
    } catch (err) {
      console.error("Rename from titlebar failed:", err);
    }
    setRenamingTabId(null);
  };

  // ── Tab reorder drag state ─────────────────────────────
  const dragRef = useRef<{
    tabId: string;
    startX: number;
    index: number;
  } | null>(null);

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
    (e: React.DragEvent, tabId: string, index: number) => {
      dragRef.current = { tabId, startX: e.clientX, index };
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
        reorderTabs(dragRef.current.index, index);
        dragRef.current.index = index;
      }
    },
    [reorderTabs],
  );

  const handleDragEnd = useCallback(() => {
    dragRef.current = null;
  }, []);

  // ── Window dragging ────────────────────────────────────
  const handleMouseDown = useCallback(
    async (e: React.MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement;
      if (target.closest("button, a, input, select, [role='button']")) return;
      if (e.buttons !== 1) return;

      try {
        const { getCurrentWindow } = await import("@tauri-apps/api/window");
        const win = getCurrentWindow();
        if (e.detail === 2) {
          await win.toggleMaximize();
        } else {
          await win.startDragging();
        }
      } catch {
        // Dev mode fallback
      }
    },
    [],
  );

  // ── Unified titlebar with fixed slots ────────────────────
  return (
    <div
      className="titlebar-container flex items-center h-titlebar border-b border-border/30 select-none shrink-0"
      data-onboard="palette"
      style={{
        backgroundColor: "var(--sidebar)",
        pointerEvents: isMac ? "none" : undefined,
      }}
    >
      {isMac && <div className="w-[74px] shrink-0" />}

      <div
        onMouseDown={handleMouseDown}
        className="flex-1 flex items-center"
        style={{ pointerEvents: isMac ? "auto" : undefined }}
      >
        {/* SLOT LEFT — flex-1 only when tabs aren't shown (balances centered title) */}
        <div className={cn("flex items-center justify-start", !(hasOpenTabs && splitMode === "none") && "flex-1")}>
          <TitlebarActions side="left" />
        </div>

        {hasOpenTabs && splitMode === "none" ? (
          <>
            {/* SLOT CENTER — tab bar grows to fill remaining space, starts from left */}
            <div className="flex-1 flex items-center gap-0.5 min-w-0 overflow-x-auto scrollbar-none">
              {tabs.map((tab, index) => {
                const isActive = tab.id === activeTabId;
                const isNew = tab.path === NEW_FILE;

                return (
                  <div
                    key={tab.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, tab.id, index)}
                    onDragOver={(e) => handleDragOver(e, index)}
                    onDragEnd={handleDragEnd}
                    onMouseDown={(e) => handleMiddleClick(e, tab.id)}
                    onContextMenu={(e) => handleContextMenu(e, tab.id)}
                    onClick={() => {
                      if (isActive && !isNew) {
                        setRenamingTabId(tab.id);
                        setNewName(tab.title);
                      } else {
                        switchTab(tab.id);
                      }
                    }}
                    className={cn(
                      "group flex items-center gap-2 px-3 py-1.5 rounded-md text-xs cursor-pointer transition-colors min-w-0 max-w-[200px]",
                      isActive
                        ? "bg-foreground/[0.05] text-foreground"
                        : "text-muted-foreground hover:bg-foreground/[0.04]",
                    )}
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
                        onBlur={() => handleRenameSubmit(tab)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleRenameSubmit(tab);
                          if (e.key === "Escape") setRenamingTabId(null);
                        }}
                        className="bg-background border border-primary/30 rounded px-1 py-0 w-full outline-hidden"
                        onClick={(e) => e.stopPropagation()}
                      />
                    ) : (
                      <span className="truncate max-w-[120px]">
                        {isNew ? t("editor.untitled") : tab.title}
                      </span>
                    )}
                    {tab.isUnsaved && (
                      <span
                        className={cn(
                          "w-1.5 h-1.5 rounded-full shrink-0",
                          isActive
                            ? "bg-foreground-secondary/50"
                            : "bg-foreground-secondary/30",
                        )}
                      />
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        closeTab(tab.id);
                      }}
                      className={cn(
                        "p-0.5 rounded-sm shrink-0 transition-all",
                        "opacity-0 group-hover:opacity-100",
                        "hover:bg-foreground/10 text-muted-foreground/50 hover:text-foreground",
                      )}
                      aria-label={t("tabs.closeTab", { title: tab.title })}
                    >
                      <X size={12} />
                    </button>
                  </div>
                );
              })}

              {/* New tab button */}
              <button
                onClick={newFile}
                className="p-1.5 rounded-md text-muted-foreground/50 hover:text-muted-foreground hover:bg-foreground/[0.04] transition-colors shrink-0"
                aria-label={t("tabs.newTab")}
                title={t("tabs.newTab")}
              >
                <Plus size={14} />
              </button>
            </div>

            {/* Context menu */}
            {contextMenu && (() => {
              const ctxTab = rawTabs.find((t) => t.id === contextMenu.tabId);
              return (
                <div
                  ref={ctxRef}
                  className="fixed z-[100] min-w-[180px] rounded-lg border border-border bg-background shadow-xl py-1 text-xs text-foreground"
                  style={{ top: contextMenu.y, left: contextMenu.x }}
                >
                  {ctxTab && ctxTab.path !== NEW_FILE && (
                    <button
                      className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-foreground/5 transition-colors"
                      onClick={() => {
                        void revealPath(ctxTab.path);
                        setContextMenu(null);
                      }}
                    >
                      <FolderOpen size={13} className="text-muted-foreground/60" />
                      {t("sidebar.contextMenu.reveal", "Mostra nel Finder")}
                    </button>
                  )}
                  <button
                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-foreground/5 transition-colors"
                    onClick={() => {
                      handleOpenInOtherPane(contextMenu.tabId);
                      setContextMenu(null);
                    }}
                  >
                    <Columns2 size={13} className="text-muted-foreground/60" />
                    {t("split.openInOtherPane")}
                  </button>
                  <div className="h-px bg-border my-1" />
                  <button
                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-foreground/5 transition-colors text-red-400"
                    onClick={() => {
                      closeTab(contextMenu.tabId);
                      setContextMenu(null);
                    }}
                  >
                    <X size={13} />
                    {t("tabs.close", "Chiudi tab")}
                  </button>
                </div>
              );
            })()}
          </>
        ) : hasOpenTabs ? (
          /* SLOT CENTER — split mode: just show title, tabs are in pane bars */
          <div className="flex-1 flex justify-center">
            <DocumentTitle />
          </div>
        ) : (
          /* SLOT CENTER — branding */
          <div className="flex-1 flex justify-center">
            <DocumentTitle />
          </div>
        )}

        {/* SLOT RIGHT — flex-1 only when title is centered (balances left slot) */}
        <div className={cn("flex items-center justify-end", !(hasOpenTabs && splitMode === "none") && "flex-1")}>
          <button
            onClick={() => void openSettingsWindow()}
            className="p-1.5 rounded-md hover:bg-foreground/5 transition-colors text-muted-foreground hover:text-foreground shrink-0 mr-1"
            aria-label={t("titlebar.settings")}
            data-onboard="settings"
          >
            <Settings size={16} />
          </button>
        </div>
      </div>

      {!isMac && <WindowControls />}
    </div>
  );
}
