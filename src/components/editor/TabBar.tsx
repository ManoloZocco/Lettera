import { useRef, useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { X, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import { NEW_FILE } from "@/lib/path-utils";

/** Transparent 1x1 GIF used as drag image */
const TRANSPARENT_IMG = (() => {
  const img = new Image();
  img.src = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  return img;
})();

export function TabBar() {
  const { t } = useTranslation();
  // Select the raw tabs array — project out `content` in useMemo to avoid
  // re-renders on every keystroke while keeping stable object references.
  const rawTabs = useAppStore((s) => s.tabs);
  const tabs = useMemo(
    () => rawTabs.map(({ id, path, title, isUnsaved }) => ({ id, path, title, isUnsaved })),
    [rawTabs],
  );
  const activeTabId = useAppStore((s) => s.activeTabId);
  const switchTab = useAppStore((s) => s.switchTab);
  const closeTab = useAppStore((s) => s.closeTab);
  const reorderTabs = useAppStore((s) => s.reorderTabs);
  const newFile = useAppStore((s) => s.newFile);

  const dragRef = useRef<{ tabId: string; startX: number; index: number } | null>(null);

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

  // Hide tab bar when 0 or 1 tabs open (cleaner look)
  if (tabs.length <= 1) return null;

  return (
    <div
      className="tab-bar flex items-end gap-0 px-1 pt-1 shrink-0 overflow-x-auto scrollbar-none border-b border-border select-none"
      style={{ backgroundColor: "var(--bg-titlebar)" }}
    >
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
            onClick={() => switchTab(tab.id)}
            className={cn(
              "group relative flex items-center gap-1.5 pl-3 pr-1 py-1.5 rounded-t-lg text-xs cursor-pointer transition-colors max-w-[180px] min-w-[100px]",
              isActive
                ? "bg-background text-foreground border-x border-t border-border"
                : "text-foreground-secondary/60 hover:text-foreground-secondary hover:bg-foreground/5",
            )}
          >
            <FileText
              size={12}
              className={cn(
                "shrink-0",
                isActive ? "text-accent" : "text-foreground-secondary/40",
              )}
            />
            <span className="truncate flex-1">
              {isNew ? t("editor.untitled") : tab.title}
            </span>
            {tab.isUnsaved && (
              <span
                className={cn(
                  "w-1.5 h-1.5 rounded-full shrink-0",
                  isActive ? "bg-foreground-secondary/50" : "bg-foreground-secondary/30",
                )}
              />
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                closeTab(tab.id);
              }}
              className={cn(
                "p-0.5 rounded-sm shrink-0 transition-colors",
                "opacity-0 group-hover:opacity-100",
                "hover:bg-foreground/10 text-foreground-secondary/50 hover:text-foreground",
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
        className="flex items-center justify-center w-7 h-7 rounded-md text-foreground-secondary/40 hover:text-foreground-secondary hover:bg-foreground/5 transition-colors shrink-0 ml-0.5 mb-0.5"
        aria-label={t("tabs.newTab")}
        title={t("tabs.newTab")}
      >
        <span className="text-sm leading-none">+</span>
      </button>
    </div>
  );
}
