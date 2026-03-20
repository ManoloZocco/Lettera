import { useState } from "react";
import { useAppStore, type FileEntry as FileEntryType } from "@/stores/app-store";
import { ChevronRight, File, Folder } from "lucide-react";
import { cn } from "@/lib/utils";
import { FileContextMenu } from "./FileContextMenu";

interface FileTreeProps {
  entries: FileEntryType[];
  depth: number;
}

export function FileTree({ entries, depth }: FileTreeProps) {
  return (
    <div>
      {entries.map((entry) => (
        <FileTreeItem key={entry.path} entry={entry} depth={depth} />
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

function FileTreeItem({ entry, depth }: { entry: FileEntryType; depth: number }) {
  const [expanded, setExpanded] = useState(depth < 1);
  const currentFile = useAppStore((s) => s.currentFile);
  const openFile = useAppStore((s) => s.openFile);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  const isActive = currentFile === entry.path;
  const isMarkdown = !entry.isDirectory && /\.(md|mdx|markdown|txt)$/i.test(entry.name);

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
    <div>
      <button
        onClick={handleClick}
        onContextMenu={handleContextMenu}
        className={cn(
          "flex items-center gap-1 w-full px-1.5 py-[3px] rounded-md text-xs transition-colors text-left",
          isActive
            ? "bg-accent/15 text-accent"
            : "text-foreground-secondary hover:bg-foreground/5 hover:text-foreground"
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
            <span className="w-3" /> {/* Spacer to align with folders */}
            <File
              size={14}
              className={cn("shrink-0", !isMarkdown && "opacity-50")}
            />
          </>
        )}
        <span className="truncate">{entry.name}</span>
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

      {entry.isDirectory && expanded && entry.children && (
        <FileTree entries={entry.children} depth={depth + 1} />
      )}
    </div>
  );
}
