import { useEffect, useCallback } from "react";
import { useAppStore } from "@/stores/app-store";
import { NEW_FILE } from "@/lib/path-utils";
import { TipTapEditor } from "./TipTapEditor";
import { ImageViewer } from "./ImageViewer";
import { CardModeView } from "../card-mode/CardModeView";
import { cn } from "@/lib/utils";

interface EditorPaneProps {
  paneIndex: 0 | 1;
}

export function EditorPane({ paneIndex }: EditorPaneProps) {
  const pane = useAppStore((s) => s.panes[paneIndex]);
  const activePaneIndex = useAppStore((s) => s.activePaneIndex);
  const setActivePaneIndex = useAppStore((s) => s.setActivePaneIndex);
  const isActive = activePaneIndex === paneIndex;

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
        className={cn("editor-pane editor-pane-empty", isActive && "editor-pane-active")}
        onClick={handleClick}
      >
        <span className="text-muted-foreground/40 text-sm">Nessun file aperto</span>
      </div>
    );
  }

  const content = activeTab.content ?? "";
  const isImage = content.startsWith("__IMAGE__:") || content === "__IMAGE_ERROR__";
  const editorKey = `${activeTab.id}-pane-${paneIndex}`;

  return (
    <div
      className={cn("editor-pane", isActive && "editor-pane-active")}
      onClick={handleClick}
    >
      {isImage ? (
        <ImageViewer key={editorKey} content={content} filePath={activeTab.path} />
      ) : activeTab.isCardMode ? (
        <CardModeView key={editorKey} content={content} filePath={activeTab.path} />
      ) : (
        <TipTapEditor key={editorKey} content={content} paneIndex={paneIndex} />
      )}
    </div>
  );
}
