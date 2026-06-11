import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { useAppStore, type FileEntry as FileEntryType } from "@/stores/app-store";
import { ChevronRight, Folder } from "lucide-react";
import { getFileIcon, isOpenable } from "@/lib/file-icons";
import { cn } from "@/lib/utils";
import { FileContextMenu } from "./FileContextMenu";
import { renamePath, readDirectory } from "@/lib/tauri";
import { getFileName, getFolderPath, joinPath } from "@/lib/path-utils";
import * as Tooltip from "@radix-ui/react-tooltip";
import { useFileTreeCtx, sortEntries } from "./FileTreeContext";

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

/**
 * Physically moves a file/folder into a directory, with an "Undo" toast —
 * a stray drag & drop should never be a one-way operation.
 */
async function moveIntoFolder(sourcePath: string, targetDirPath: string) {
  const fileName = getFileName(sourcePath);
  const newPath = joinPath(targetDirPath, fileName);
  try {
    await renamePath(sourcePath, newPath);
    useAppStore.getState().renameTabPath(sourcePath, newPath);
    await refreshTree();
    const [{ toast }, { default: i18n }] = await Promise.all([
      import("sonner"),
      import("@/i18n"),
    ]);
    toast.success(
      i18n.t("fileMenu.moved", { defaultValue: "Moved \u201c{{name}}\u201d", name: fileName }),
      {
        description: getFileName(targetDirPath),
        action: {
          label: i18n.t("common.undo", "Undo"),
          onClick: async () => {
            try {
              await renamePath(newPath, sourcePath);
              useAppStore.getState().renameTabPath(newPath, sourcePath);
              await refreshTree();
            } catch (err) {
              console.error("Undo move failed:", err);
            }
          },
        },
        duration: 8000,
      },
    );
  } catch (err) {
    console.error("Move failed:", err);
  }
}

export function FileTree({ entries, depth, parentPath = null }: FileTreeProps) {
  const activeProjectDir = useAppStore((s) => s.activeProjectDir);
  const projectManifest = useAppStore((s) => s.projectManifest);
  const reorderFileTree = useAppStore((s) => s.reorderFileTree);
  const ctx = useFileTreeCtx();
  const dragState = useRef<{ index: number; path: string } | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const sortedEntries = useMemo(
    () => (ctx ? sortEntries(entries, ctx.sortMode) : entries),
    [entries, ctx],
  );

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
        await moveIntoFolder(sourcePath, targetEntry.path);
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
        <div role="tree" aria-label="File explorer">
          {sortedEntries.map((entry, index) => (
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

  const isRoot = depth === 0;
  return (
    <div role={isRoot ? "tree" : "group"} aria-label={isRoot ? "File explorer" : undefined}>
      {sortedEntries.map((entry, index) => (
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
  multiPaths?: string[];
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
  const isUnsaved = useAppStore((s) =>
    !entry.isDirectory &&
    s.tabs.some((t) => t.isUnsaved && t.path === entry.path),
  );
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const ctx = useFileTreeCtx();
  const isEditing = ctx?.editingPath === entry.path;
  const isSelected = !entry.isDirectory && (ctx?.selectedSet.has(entry.path) ?? false);

  // Collapse-all: react to bumps of the shared version counter using the
  // "adjust state on prop change" pattern (React docs) to avoid setState-in-effect.
  const collapseVersion = ctx?.collapseVersion ?? 0;
  const [prevCollapseVersion, setPrevCollapseVersion] = useState(collapseVersion);
  if (prevCollapseVersion !== collapseVersion) {
    setPrevCollapseVersion(collapseVersion);
    if (entry.isDirectory && collapseVersion > 0) {
      setExpanded(false);
    }
  }

  const isActive = currentFile === entry.path;
  const openable = !entry.isDirectory && isOpenable(entry.name);

  const handleClick = (e: React.MouseEvent) => {
    if (entry.isDirectory) {
      setExpanded(!expanded);
      return;
    }
    // File: notify selection context first, then open if it's a plain click.
    if (ctx) {
      ctx.onFileClick(entry.path, e);
      const modified = e.shiftKey || e.metaKey || e.ctrlKey;
      if (modified) return; // selection-only, don't open
    }
    openFile(entry.path);
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    // Let the context decide whether to open a multi-selection menu.
    const handled = ctx?.onRowContextMenu(entry.path, entry.isDirectory, e);
    if (handled) {
      const multi = Array.from(ctx!.selectedSet);
      setContextMenu({
        x: e.clientX,
        y: e.clientY,
        path: entry.path,
        isDirectory: entry.isDirectory,
        multiPaths: multi,
      });
      return;
    }
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      path: entry.path,
      isDirectory: entry.isDirectory,
    });
  };

  const currentLevel = depth + 1;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const root = e.currentTarget.closest('[role="tree"]');
    if (!root) return;
    const items = Array.from(
      root.querySelectorAll<HTMLButtonElement>('[role="treeitem"]'),
    );
    const idx = items.indexOf(e.currentTarget);

    switch (e.key) {
      case "ArrowDown": {
        e.preventDefault();
        const nextItem = items[idx + 1];
        if (idx >= 0 && nextItem) nextItem.focus();
        break;
      }
      case "ArrowUp": {
        e.preventDefault();
        const prevItem = items[idx - 1];
        if (idx > 0 && prevItem) prevItem.focus();
        break;
      }
      case "ArrowRight": {
        if (!entry.isDirectory) break;
        e.preventDefault();
        if (!expanded) {
          setExpanded(true);
        } else {
          const next = items[idx + 1];
          if (next && Number(next.getAttribute("aria-level")) > currentLevel) {
            next.focus();
          }
        }
        break;
      }
      case "ArrowLeft": {
        e.preventDefault();
        if (entry.isDirectory && expanded) {
          setExpanded(false);
        } else {
          for (let i = idx - 1; i >= 0; i--) {
            const prevRow = items[i];
            if (!prevRow) continue;
            const lvl = Number(prevRow.getAttribute("aria-level"));
            if (lvl < currentLevel) {
              prevRow.focus();
              break;
            }
          }
        }
        break;
      }
      case "F2": {
        e.preventDefault();
        ctx?.setEditingPath(entry.path);
        break;
      }
      case "Enter":
      case " ": {
        e.preventDefault();
        // Synthesize a plain click (no modifiers) for keyboard activation.
        handleClick(e as unknown as React.MouseEvent);
        break;
      }
    }
  };

  // ── Inline rename input (F2) ───────────────────────────
  const renameInputRef = useRef<HTMLInputElement>(null);
  const [draftName, setDraftName] = useState(entry.name);
  // Reset the draft when entering edit mode (adjust-state-on-prop-change pattern).
  const [prevEditing, setPrevEditing] = useState(isEditing);
  if (prevEditing !== isEditing) {
    setPrevEditing(isEditing);
    if (isEditing) setDraftName(entry.name);
  }

  useEffect(() => {
    if (!isEditing) return;
    // Focus + select filename stem (without extension) after mount.
    const raf = requestAnimationFrame(() => {
      const input = renameInputRef.current;
      if (!input) return;
      input.focus();
      const dot = entry.name.lastIndexOf(".");
      if (!entry.isDirectory && dot > 0) {
        input.setSelectionRange(0, dot);
      } else {
        input.select();
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [isEditing, entry.name, entry.isDirectory]);

  const commitRename = useCallback(async () => {
    const trimmed = draftName.trim();
    if (!trimmed || trimmed === entry.name) {
      ctx?.setEditingPath(null);
      return;
    }
    try {
      const dir = getFolderPath(entry.path);
      const newPath = joinPath(dir, trimmed);
      await renamePath(entry.path, newPath);
      useAppStore.getState().renameTabPath(entry.path, newPath);
      await refreshTree();
    } catch (err) {
      console.error("Rename failed:", err);
    }
    ctx?.setEditingPath(null);
  }, [draftName, entry.name, entry.path, ctx]);

  return (
    <Tooltip.Provider delayDuration={600}>
      <Tooltip.Root>
        <div>
          <Tooltip.Trigger asChild>
            <button
              role="treeitem"
              aria-level={currentLevel}
              aria-expanded={entry.isDirectory ? expanded : undefined}
              aria-selected={
                isSelected || (!entry.isDirectory && isActive) ? true : undefined
              }
              data-selected={isSelected ? "true" : undefined}
              data-sidebar-file={!entry.isDirectory ? "true" : undefined}
              data-path={entry.path}
              draggable={!isEditing}
              onDragStart={() => onDragStart(index)}
              onDragOver={(e) => onDragOver(e, index)}
              onDrop={() => onDrop(index)}
              onDragEnd={onDragEnd}
              onClick={isEditing ? undefined : handleClick}
              onContextMenu={handleContextMenu}
              onKeyDown={handleKeyDown}
              className={cn(
                "flex items-center gap-1 w-full px-1.5 py-[3px] rounded-md text-xs transition-colors text-left",
                isActive
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
                isSelected && !isActive && "bg-foreground/[0.06] text-foreground",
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
              {isUnsaved && (
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full bg-primary shrink-0"
                />
              )}
              {isEditing ? (
                <input
                  ref={renameInputRef}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === "Enter") {
                      e.preventDefault();
                      commitRename();
                    } else if (e.key === "Escape") {
                      e.preventDefault();
                      ctx?.setEditingPath(null);
                    }
                  }}
                  onBlur={commitRename}
                  className="flex-1 min-w-0 px-1 py-0 text-xs rounded border border-primary/40 bg-background text-foreground outline-hidden"
                />
              ) : (
                <span className="truncate">{entry.name}</span>
              )}
            </button>
          </Tooltip.Trigger>

          {!isEditing && (
            <Tooltip.Portal>
              <Tooltip.Content
                side="right"
                sideOffset={8}
                className="z-50 rounded-md border border-border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md"
              >
                {entry.name}
              </Tooltip.Content>
            </Tooltip.Portal>
          )}

          {contextMenu && (
            <FileContextMenu
              x={contextMenu.x}
              y={contextMenu.y}
              targetPath={contextMenu.path}
              isDirectory={contextMenu.isDirectory}
              multiPaths={contextMenu.multiPaths}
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
        await moveIntoFolder(sourcePath, targetEntry.path);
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
