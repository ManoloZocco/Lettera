import { useState, useRef, useCallback } from "react";
import { useAppStore, type FileEntry as FileEntryType } from "@/stores/app-store";
import { ChevronRight, Folder } from "lucide-react";
import { getFileIcon, isOpenable } from "@/lib/file-icons";
import { cn } from "@/lib/utils";
import { FileContextMenu } from "./FileContextMenu";
import { renamePath, readDirectory } from "@/lib/tauri";
import { getFileName, joinPath } from "@/lib/path-utils";
import * as Tooltip from "@radix-ui/react-tooltip";

interface FileTreeProps {
  entries: FileEntryType[];
  depth: number;
  parentPath?: string | null;
}

async function refreshTree() {
  const { currentFolder, setFileTree } = useAppStore.getState();
  if (currentFolder) {
    const tree = await readDirectory(currentFolder);
    setFileTree(tree);
  }
}

export function FileTree({ entries, depth, parentPath = null }: FileTreeProps) {
  const activeProjectDir = useAppStore((s) => s.activeProjectDir);
  const projectManifest = useAppStore((s) => s.projectManifest);
  const reorderFileTree = useAppStore((s) => s.reorderFileTree);
  const dragState = useRef<{ index: number; path: string } | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const handleDragStart = useCallback((index: number, path: string) => {
    dragState.current = { index, path };
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOverIndex(index);
  }, []);

  const handleDrop = useCallback(
    async (targetIndex: number, targetEntry: FileEntryType) => {
      if (!dragState.current) return;

      const sourcePath = dragState.current.path;

      // If dropped ON a directory, move the file into it
      if (targetEntry.isDirectory && sourcePath !== targetEntry.path) {
        try {
          const fileName = getFileName(sourcePath);
          const newPath = joinPath(targetEntry.path, fileName);
          await renamePath(sourcePath, newPath);
          await refreshTree();
        } catch (err) {
          console.error("Move failed:", err);
        }
      }
      // If dropped on the same level (for reordering)
      else if (dragState.current.index !== targetIndex) {
        reorderFileTree(parentPath ?? null, dragState.current.index, targetIndex);
      }

      dragState.current = null;
      setDragOverIndex(null);
    },
    [parentPath, reorderFileTree],
  );

  const handleDragEnd = useCallback(() => {
    dragState.current = null;
    setDragOverIndex(null);
  }, []);

  // Binder project view — show project title instead of file tree
  if (activeProjectDir && projectManifest && depth === 0) {
    return (
      <div className="binder-project-view">
        <div className="project-title font-medium p-2 text-primary">{projectManifest.title}</div>
        <div className="px-2 text-xs text-muted-foreground italic tracking-wide mb-2 opacity-50">BINDER PROJECT</div>
        {/* Render the regular file tree below the binder header */}
        <div>
          {entries.map((entry, index) => (
            <FileTreeItem
              key={entry.path}
              entry={entry}
              depth={depth}
              index={index}
              isDragOver={dragOverIndex === index}
              onDragStart={(idx) => handleDragStart(idx, entry.path)}
              onDragOver={handleDragOver}
              onDrop={(idx) => handleDrop(idx, entry)}
              onDragEnd={handleDragEnd}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      {entries.map((entry, index) => (
        <FileTreeItem
          key={entry.path}
          entry={entry}
          depth={depth}
          index={index}
          isDragOver={dragOverIndex === index}
          onDragStart={(idx) => handleDragStart(idx, entry.path)}
          onDragOver={handleDragOver}
          onDrop={(idx) => handleDrop(idx, entry)}
          onDragEnd={handleDragEnd}
        />
      ))}
    </div>
  );
}

interface ContextMenuState {
  x: number;
  y: number;
  path: string;
  isDirectory: boolean;
}

interface FileTreeItemProps {
  entry: FileEntryType;
  depth: number;
  index: number;
  isDragOver: boolean;
  onDragStart: (index: number) => void;
  onDragOver: (e: React.DragEvent, index: number) => void;
  onDrop: (index: number) => void;
  onDragEnd: () => void;
}

function FileTreeItem({
  entry, depth, index,
  isDragOver, onDragStart, onDragOver, onDrop, onDragEnd,
}: FileTreeItemProps) {
  const [expanded, setExpanded] = useState(depth < 1);
  const currentFile = useAppStore((s) => s.currentFile);
  const openFile = useAppStore((s) => s.openFile);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  const isActive = currentFile === entry.path;
  const openable = !entry.isDirectory && isOpenable(entry.name);

  const handleClick = () => {
    if (entry.isDirectory) {
      setExpanded(!expanded);
    } else {
      openFile(entry.path);
    }
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      path: entry.path,
      isDirectory: entry.isDirectory,
    });
  };

  return (
    <Tooltip.Provider delayDuration={600}>
      <Tooltip.Root>
        <div>
          <Tooltip.Trigger asChild>
            <button
              draggable
              onDragStart={() => onDragStart(index)}
              onDragOver={(e) => onDragOver(e, index)}
              onDrop={() => onDrop(index)}
              onDragEnd={onDragEnd}
              onClick={handleClick}
              onContextMenu={handleContextMenu}
              className={cn(
                "flex items-center gap-1 w-full px-1.5 py-[3px] rounded-md text-xs transition-colors text-left",
                isActive
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
                isDragOver && "ring-1 ring-primary/40 bg-primary/5",
              )}
              style={{ paddingLeft: `${depth * 12 + 6}px` }}
            >
              {entry.isDirectory ? (
                <>
                  <ChevronRight
                    size={12}
                    className={cn(
                      "shrink-0 transition-transform duration-150",
                      expanded && "rotate-90"
                    )}
                  />
                  <Folder size={14} className="shrink-0" />
                </>
              ) : (
                <>
                  <span className="w-3 shrink-0" />
                  {(() => {
                    const Icon = getFileIcon(entry.name);
                    return <Icon size={14} className={cn("shrink-0", !openable && "opacity-50")} />;
                  })()}
                </>
              )}
              <span className="truncate">{entry.name}</span>
            </button>
          </Tooltip.Trigger>

          <Tooltip.Portal>
            <Tooltip.Content
              side="right"
              sideOffset={8}
              className="z-50 rounded-md border border-border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md"
            >
              {entry.name}
            </Tooltip.Content>
          </Tooltip.Portal>

          {contextMenu && (
            <FileContextMenu
              x={contextMenu.x}
              y={contextMenu.y}
              targetPath={contextMenu.path}
              isDirectory={contextMenu.isDirectory}
              onClose={() => setContextMenu(null)}
            />
          )}

          {entry.isDirectory && expanded && entry.children && (
            <FileTree entries={entry.children} depth={depth + 1} parentPath={entry.path} />
          )}
        </div>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}

// ── Card View ──────────────────────────────────────────────

import { useEffect } from "react";
import { getExtension, stripExtension } from "@/lib/path-utils";
import { relativeDate } from "@/lib/date-utils";
import { getFilePreviews } from "@/lib/tauri";

interface FileCardListProps {
  entries: FileEntryType[];
  depth: number;
  parentPath?: string | null;
}

export function FileCardList({ entries, depth, parentPath = null }: FileCardListProps) {
  const reorderFileTree = useAppStore((s) => s.reorderFileTree);
  const language = useAppStore((s) => s.settings.language);
  const dragState = useRef<{ index: number; path: string } | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [previews, setPreviews] = useState<Record<string, string>>({});

  // Lazy-load previews for visible file entries
  useEffect(() => {
    const filePaths = entries
      .filter((e) => !e.isDirectory)
      .map((e) => e.path);
    if (filePaths.length === 0) return;

    let cancelled = false;
    getFilePreviews(filePaths)
      .then((result) => {
        if (!cancelled) setPreviews(result);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [entries]);

  const handleDragStart = useCallback((index: number, path: string) => {
    dragState.current = { index, path };
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOverIndex(index);
  }, []);

  const handleDrop = useCallback(
    async (targetIndex: number, targetEntry: FileEntryType) => {
      if (!dragState.current) return;
      const sourcePath = dragState.current.path;

      if (targetEntry.isDirectory && sourcePath !== targetEntry.path) {
        try {
          const fileName = getFileName(sourcePath);
          const newPath = joinPath(targetEntry.path, fileName);
          await renamePath(sourcePath, newPath);
          await refreshTree();
        } catch (err) {
          console.error("Move failed:", err);
        }
      } else if (dragState.current.index !== targetIndex) {
        reorderFileTree(parentPath ?? null, dragState.current.index, targetIndex);
      }

      dragState.current = null;
      setDragOverIndex(null);
    },
    [parentPath, reorderFileTree],
  );

  const handleDragEnd = useCallback(() => {
    dragState.current = null;
    setDragOverIndex(null);
  }, []);

  return (
    <div>
      {entries.map((entry, index) => {
        if (entry.isDirectory) {
          return (
            <CardFolder
              key={entry.path}
              entry={entry}
              depth={depth}
              index={index}
              isDragOver={dragOverIndex === index}
              onDragStart={(idx) => handleDragStart(idx, entry.path)}
              onDragOver={handleDragOver}
              onDrop={(idx) => handleDrop(idx, entry)}
              onDragEnd={handleDragEnd}
              language={language}
            />
          );
        }
        return (
          <FileCard
            key={entry.path}
            entry={entry}
            index={index}
            isDragOver={dragOverIndex === index}
            preview={previews[entry.path]}
            language={language}
            onDragStart={(idx) => handleDragStart(idx, entry.path)}
            onDragOver={handleDragOver}
            onDrop={(idx) => handleDrop(idx, entry)}
            onDragEnd={handleDragEnd}
          />
        );
      })}
    </div>
  );
}

// ── FileCard (single file) ─────────────────────────────────

interface FileCardProps {
  entry: FileEntryType;
  index: number;
  isDragOver: boolean;
  preview?: string;
  language: string;
  onDragStart: (index: number) => void;
  onDragOver: (e: React.DragEvent, index: number) => void;
  onDrop: (index: number) => void;
  onDragEnd: () => void;
}

function FileCard({
  entry, index, isDragOver, preview, language,
  onDragStart, onDragOver, onDrop, onDragEnd,
}: FileCardProps) {
  const currentFile = useAppStore((s) => s.currentFile);
  const openFile = useAppStore((s) => s.openFile);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  const isActive = currentFile === entry.path;
  const ext = getExtension(entry.path);
  const title = stripExtension(entry.name);
  const dateStr = entry.modifiedAt ? relativeDate(entry.modifiedAt, language) : "";

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, path: entry.path, isDirectory: false });
  };

  return (
    <>
      <button
        draggable
        onDragStart={() => onDragStart(index)}
        onDragOver={(e) => onDragOver(e, index)}
        onDrop={() => onDrop(index)}
        onDragEnd={onDragEnd}
        onClick={() => openFile(entry.path)}
        onContextMenu={handleContextMenu}
        className={cn(
          "file-card",
          isActive && "is-active",
          isDragOver && "file-card-drag-over",
        )}
      >
        <div className="file-card-header">
          <span className="file-card-ext">{ext ? `.${ext}` : ""}</span>
          <span className="file-card-date">{dateStr}</span>
        </div>
        <div className="file-card-title">{title}</div>
        {preview && (
          <div className="file-card-preview">{preview}</div>
        )}
      </button>

      {contextMenu && (
        <FileContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          targetPath={contextMenu.path}
          isDirectory={contextMenu.isDirectory}
          onClose={() => setContextMenu(null)}
        />
      )}
    </>
  );
}

// ── CardFolder (compact directory accordion) ───────────────

interface CardFolderProps {
  entry: FileEntryType;
  depth: number;
  index: number;
  isDragOver: boolean;
  language: string;
  onDragStart: (index: number) => void;
  onDragOver: (e: React.DragEvent, index: number) => void;
  onDrop: (index: number) => void;
  onDragEnd: () => void;
}

function CardFolder({
  entry, depth, index, isDragOver,
  onDragStart, onDragOver, onDrop, onDragEnd,
}: CardFolderProps) {
  const [expanded, setExpanded] = useState(depth < 1);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, path: entry.path, isDirectory: true });
  };

  return (
    <div>
      <button
        draggable
        onDragStart={() => onDragStart(index)}
        onDragOver={(e) => onDragOver(e, index)}
        onDrop={() => onDrop(index)}
        onDragEnd={onDragEnd}
        onClick={() => setExpanded(!expanded)}
        onContextMenu={handleContextMenu}
        className={cn(
          "flex items-center gap-1 w-full px-3 py-[5px] text-xs transition-colors text-left text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
          isDragOver && "ring-1 ring-primary/40 bg-primary/5",
        )}
      >
        <ChevronRight
          size={12}
          className={cn(
            "shrink-0 transition-transform duration-150",
            expanded && "rotate-90",
          )}
        />
        <Folder size={14} className="shrink-0" />
        <span className="truncate font-medium">{entry.name}</span>
      </button>

      {contextMenu && (
        <FileContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          targetPath={contextMenu.path}
          isDirectory={contextMenu.isDirectory}
          onClose={() => setContextMenu(null)}
        />
      )}

      {expanded && entry.children && (
        <FileCardList entries={entry.children} depth={depth + 1} parentPath={entry.path} />
      )}
    </div>
  );
}
