import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FilePlus, FolderPlus, Pencil, Trash2 } from "lucide-react";
import { createFile, createDirectory, renamePath, deletePath, readDirectory } from "@/lib/tauri";
import { useAppStore } from "@/stores/app-store";
import { getFolderPath } from "@/lib/path-utils";

interface ContextMenuProps {
  x: number;
  y: number;
  targetPath: string;
  isDirectory: boolean;
  onClose: () => void;
}

export function FileContextMenu({ x, y, targetPath, isDirectory, onClose }: ContextMenuProps) {
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState<"file" | "folder" | null>(null);
  const [createName, setCreateName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const refreshTree = async () => {
    const { currentFolder, setFileTree } = useAppStore.getState();
    if (currentFolder) {
      const tree = await readDirectory(currentFolder);
      setFileTree(tree);
    }
  };

  const parentDir = isDirectory ? targetPath : getFolderPath(targetPath);
  const fileName = targetPath.split(/[/\\]/).pop() ?? "";

  useEffect(() => {
    if (renaming || creating) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [renaming, creating]);

  const handleNewFile = () => {
    setCreating("file");
    setCreateName("untitled.md");
  };

  const handleNewFolder = () => {
    setCreating("folder");
    setCreateName("New Folder");
  };

  const handleRename = () => {
    setRenaming(true);
    setNewName(fileName);
  };

  const handleDelete = async () => {
    onClose();
    try {
      await deletePath(targetPath);
      await refreshTree();
    } catch (err) {
      console.error("Delete failed:", err);
    }
  };

  const submitRename = async () => {
    if (!newName.trim() || newName === fileName) {
      setRenaming(false);
      return;
    }
    try {
      const dir = getFolderPath(targetPath);
      const sep = targetPath.includes("/") ? "/" : "\\";
      const newPath = dir + sep + newName;
      await renamePath(targetPath, newPath);
      await refreshTree();
    } catch (err) {
      console.error("Rename failed:", err);
    }
    onClose();
  };

  const submitCreate = async () => {
    if (!createName.trim()) {
      setCreating(null);
      return;
    }
    try {
      const sep = targetPath.includes("/") ? "/" : "\\";
      const newPath = parentDir + sep + createName;
      if (creating === "folder") {
        await createDirectory(newPath);
      } else {
        await createFile(newPath);
      }
      await refreshTree();
    } catch (err) {
      console.error("Create failed:", err);
    }
    onClose();
  };

  // Inline rename/create input
  if (renaming) {
    return (
      <div className="fixed inset-0 z-[70]" onClick={onClose}>
        <div
          className="absolute bg-background border border-border rounded-lg shadow-lg p-2"
          style={{ left: x, top: y }}
          onClick={(e) => e.stopPropagation()}
        >
          <input
            ref={inputRef}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submitRename();
              if (e.key === "Escape") onClose();
            }}
            className="w-40 px-2 py-1 text-xs rounded border border-border bg-background-secondary text-foreground outline-none focus:border-accent"
          />
        </div>
      </div>
    );
  }

  if (creating) {
    return (
      <div className="fixed inset-0 z-[70]" onClick={onClose}>
        <div
          className="absolute bg-background border border-border rounded-lg shadow-lg p-2"
          style={{ left: x, top: y }}
          onClick={(e) => e.stopPropagation()}
        >
          <p className="text-[10px] text-foreground-secondary mb-1">
            {creating === "folder" ? "New folder name" : "New file name"}
          </p>
          <input
            ref={inputRef}
            value={createName}
            onChange={(e) => setCreateName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submitCreate();
              if (e.key === "Escape") onClose();
            }}
            className="w-40 px-2 py-1 text-xs rounded border border-border bg-background-secondary text-foreground outline-none focus:border-accent"
          />
        </div>
      </div>
    );
  }

  const items = [
    { label: "New File", icon: <FilePlus size={13} />, onClick: handleNewFile },
    { label: "New Folder", icon: <FolderPlus size={13} />, onClick: handleNewFolder },
    { label: "Rename", icon: <Pencil size={13} />, onClick: handleRename },
    { label: "Delete", icon: <Trash2 size={13} />, onClick: handleDelete, danger: true },
  ];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[70]" onClick={onClose}>
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ duration: 0.1 }}
          className="absolute min-w-[150px] bg-background border border-border rounded-lg shadow-lg py-1"
          style={{ left: x, top: y }}
          onClick={(e) => e.stopPropagation()}
        >
          {items.map((item) => (
            <button
              key={item.label}
              onClick={item.onClick}
              className={`w-full flex items-center gap-2 px-3 py-1.5 text-xs transition-colors text-left ${
                item.danger
                  ? "text-red-500 hover:bg-red-500/10"
                  : "text-foreground-secondary hover:bg-foreground/5 hover:text-foreground"
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
