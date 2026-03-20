import { useState } from "react";
import { useAppStore, type FileEntry as FileEntryType } from "@/stores/app-store";
import { ChevronRight, File, Folder } from "lucide-react";
import { cn } from "@/lib/utils";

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

function FileTreeItem({ entry, depth }: { entry: FileEntryType; depth: number }) {
  const [expanded, setExpanded] = useState(depth < 1);
  const currentFile = useAppStore((s) => s.currentFile);
  const setCurrentFile = useAppStore((s) => s.setCurrentFile);
  const setDocumentTitle = useAppStore((s) => s.setDocumentTitle);
  const addRecentFile = useAppStore((s) => s.addRecentFile);
  const currentFolder = useAppStore((s) => s.currentFolder);

  const isActive = currentFile === entry.path;
  const isMarkdown = !entry.isDirectory && /\.(md|mdx|markdown|txt)$/i.test(entry.name);

  const handleClick = () => {
    if (entry.isDirectory) {
      setExpanded(!expanded);
    } else {
      setCurrentFile(entry.path);
      setDocumentTitle(entry.name.replace(/\.[^.]+$/, ""));
      addRecentFile({
        name: entry.name,
        path: entry.path,
        folderPath: currentFolder ?? "",
        lastOpened: new Date().toISOString(),
      });
    }
  };

  return (
    <div>
      <button
        onClick={handleClick}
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

      {entry.isDirectory && expanded && entry.children && (
        <FileTree entries={entry.children} depth={depth + 1} />
      )}
    </div>
  );
}
