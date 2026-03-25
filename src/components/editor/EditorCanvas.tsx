import { useEffect } from "react";
import { useAppStore } from "@/stores/app-store";
import { NEW_FILE } from "@/lib/path-utils";
import { TipTapEditor } from "./TipTapEditor";
import { ImageViewer } from "./ImageViewer";
import { CardModeView } from "../card-mode/CardModeView";

export function EditorCanvas() {
  const activeTabId = useAppStore((s) => s.activeTabId);
  const currentFile = useAppStore((s) => s.currentFile);
  const fileContent = useAppStore((s) => s.fileContent);

  // Load file content when currentFile changes (and content hasn't been loaded yet)
  useEffect(() => {
    if (currentFile && currentFile !== NEW_FILE && fileContent === null) {
      useAppStore.getState().openFile(currentFile);
    }
  }, [currentFile, fileContent]);

  const isCardMode = useAppStore((s) =>
    s.tabs.find((t) => t.id === s.activeTabId)?.isCardMode ?? false
  );

  const tabContent = useAppStore((s) => {
    const tab = s.tabs.find((t) => t.id === s.activeTabId);
    return tab?.isCardMode ? (tab.content ?? "") : "";
  });

  const content = isCardMode ? tabContent : (fileContent ?? "");
  const isImage = content.startsWith("__IMAGE__:") || content === "__IMAGE_ERROR__";

  // Key forces remount when switching tabs or toggling card mode
  const editorKey = `${activeTabId ?? NEW_FILE}-${isCardMode ? "card" : "editor"}`;

  if (isImage) {
    return <ImageViewer key={editorKey} content={content} filePath={currentFile ?? ""} />;
  }

  if (isCardMode) {
    return <CardModeView key={editorKey} content={content} filePath={currentFile ?? ""} />;
  }

  return <TipTapEditor key={editorKey} content={content} />;
}
