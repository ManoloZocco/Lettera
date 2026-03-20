import { useEffect } from "react";
import { useAppStore } from "@/stores/app-store";
import { NEW_FILE } from "@/lib/path-utils";
import { TipTapEditor } from "./TipTapEditor";

export function EditorCanvas() {
  const currentFile = useAppStore((s) => s.currentFile);
  const fileContent = useAppStore((s) => s.fileContent);
  const openFile = useAppStore((s) => s.openFile);

  // Load file content when currentFile changes (and content hasn't been loaded yet)
  useEffect(() => {
    if (currentFile && currentFile !== NEW_FILE && fileContent === null) {
      openFile(currentFile);
    }
  }, [currentFile, fileContent, openFile]);

  // Key forces TipTap to remount when switching files
  const editorKey = currentFile ?? NEW_FILE;

  return <TipTapEditor key={editorKey} content={fileContent ?? ""} />;
}
