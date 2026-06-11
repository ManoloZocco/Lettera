import { useEffect, useCallback, lazy, Suspense } from "react";
import { useAppStore } from "@/stores/app-store";
import { NEW_FILE } from "@/lib/path-utils";
import { TipTapEditor } from "./TipTapEditor";
import { ImageViewer } from "./ImageViewer";
const CardModeView = lazy(() =>
  import("../card-mode/CardModeView").then((m) => ({ default: m.CardModeView }))
);
import { PaneTabBar } from "./PaneTabBar";
import { cn } from "@/lib/utils";

interface EditorPaneProps {
  paneIndex: 0 | 1;
}

export function EditorPane({ paneIndex }: EditorPaneProps) {
  const pane = useAppStore((s) => s.panes[paneIndex]);
  const activePaneIndex = useAppStore((s) => s.activePaneIndex);
  const setActivePaneIndex = useAppStore((s) => s.setActivePaneIndex);
  const splitMode = useAppStore((s) => s.splitMode);
  const isActive = activePaneIndex === paneIndex;
  const isSplit = splitMode !== "none";

  const activeTab = pane.tabs.find((t) => t.id === pane.activeTabId);

  // Load file content when needed
  useEffect(() => {
    if (activeTab && activeTab.path !== NEW_FILE && !activeTab.content) {
      useAppStore.getState().openFileInPane(activeTab.path, paneIndex);
    }
  }, [activeTab, paneIndex]);

  const handleClick = useCallback(() => {
    if (!isActive) setActivePaneIndex(paneIndex);
  }, [isActive, paneIndex, setActivePaneIndex]);

  if (!activeTab) {
    return (
      <div
        className={cn("editor-pane editor-pane-empty", isActive && isSplit && "editor-pane-active")}
        onClick={handleClick}
      >
        <span className="text-muted-foreground/40 text-sm">Nessun file aperto</span>
      </div>
    );
  }

  const content = activeTab.content ?? "";
  const isImage = content.startsWith("__IMAGE__:") || content === "__IMAGE_ERROR__";

  // ImageViewer and CardModeView need a key per-tab so they remount on file change.
  // TipTapEditor must NOT remount on tab switch — it manages tabs internally via
  // paneIndex and the tabCacheRef. A stable pane-scoped key keeps the editor
  // mounted continuously so its ProseMirror state cache survives tab switches.
  const mediaKey = `${activeTab.id}-pane-${paneIndex}`;
  const tiptapKey = `tiptap-pane-${paneIndex}`;

  return (
    <div
      className={cn("editor-pane", isActive && isSplit && "editor-pane-active")}
      onClick={handleClick}
    >
      {isSplit && <PaneTabBar paneIndex={paneIndex} />}
      {isImage ? (
        <ImageViewer key={mediaKey} content={content} filePath={activeTab.path} />
      ) : activeTab.isCardMode ? (
        <Suspense fallback={<div className="flex-1 flex items-center justify-center text-muted-foreground/60 text-sm">Caricamento...</div>}>
          <CardModeView key={mediaKey} content={content} filePath={activeTab.path} />
        </Suspense>
      ) : (
        <TipTapEditor key={tiptapKey} content={content} paneIndex={paneIndex} />
      )}
    </div>
  );
}
