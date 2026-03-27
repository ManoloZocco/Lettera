import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { FilePlus, FolderPlus, Pencil, Trash2 } from "lucide-react";
import { createFile, createDirectory, renamePath, deletePath, readDirectory } from "@/lib/tauri";
import { useAppStore } from "@/stores/app-store";
import { getFileName, getFolderPath, joinPath } from "@/lib/path-utils";

interface ContextMenuProps {
  x: number;
  y: number;
  targetPath: string;
  isDirectory: boolean;
  onClose: () => void;
}

async function refreshTree() {
  const { currentFolder, setFileTree } = useAppStore.getState();
  if (currentFolder) {
    const tree = await readDirectory(currentFolder);
    setFileTree(tree);
  }
}

/** Shared inline input for rename/create operations */
function InlineInput({
  x, y, value, label, onChange, onSubmit, onClose,
}: {
  x: number; y: number; value: string; label?: string;
  onChange: (v: string) => void; onSubmit: () => void; onClose: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTimeout(() => inputRef.current?.focus(), 50);
  }, []);

  return (
    <div className="fixed inset-0 z-[70]" onClick={onClose}>
      <div
        className="absolute bg-background border border-border rounded-lg shadow-lg p-2"
        style={{ left: x, top: y }}
        onClick={(e) => e.stopPropagation()}
      >
        {label && (
          <p className="text-[10px] text-muted-foreground mb-1">{label}</p>
        )}
        <input
          ref={inputRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") onSubmit();
            if (e.key === "Escape") onClose();
          }}
          className="w-40 px-2 py-1 text-xs rounded border border-border bg-secondary text-foreground outline-hidden focus:border-primary"
        />
      </div>
    </div>
  );
}

export function FileContextMenu({ x, y, targetPath, isDirectory, onClose }: ContextMenuProps) {
  const { t } = useTranslation();
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState<"file" | "folder" | null>(null);
  const [createName, setCreateName] = useState("");

  const parentDir = isDirectory ? targetPath : getFolderPath(targetPath);
  const fileName = getFileName(targetPath);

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
      const { ask } = await import("@tauri-apps/plugin-dialog");
      const confirmed = await ask(
        `Delete "${fileName}"? This cannot be undone.`,
        { title: "Lettera", kind: "warning", okLabel: "Delete", cancelLabel: "Cancel" },
      );
      if (!confirmed) return;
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
      const newPath = joinPath(dir, newName);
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
      const newPath = joinPath(parentDir, createName);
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

  if (renaming) {
    return (
      <InlineInput
        x={x} y={y}
        value={newName}
        onChange={setNewName}
        onSubmit={submitRename}
        onClose={onClose}
      />
    );
  }

  if (creating) {
    return (
      <InlineInput
        x={x} y={y}
        value={createName}
        label={creating === "folder" ? t("sidebar.contextMenu.newFolderName") : t("sidebar.contextMenu.newFileName")}
        onChange={setCreateName}
        onSubmit={submitCreate}
        onClose={onClose}
      />
    );
  }

  const items = [
    { label: t("sidebar.contextMenu.newFile"), icon: <FilePlus size={13} />, onClick: handleNewFile },
    { label: t("sidebar.contextMenu.newFolder"), icon: <FolderPlus size={13} />, onClick: handleNewFolder },
    { label: t("sidebar.contextMenu.rename"), icon: <Pencil size={13} />, onClick: handleRename },
    { label: t("sidebar.contextMenu.delete"), icon: <Trash2 size={13} />, onClick: handleDelete, danger: true },
  ];

  return (
    <div className="fixed inset-0 z-[70]" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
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
                ? "text-destructive hover:bg-destructive/10"
                : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
            }`}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </motion.div>
    </div>
  );
}
