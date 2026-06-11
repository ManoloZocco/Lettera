import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { FilePlus, FolderPlus, Pencil, Trash2, Pin, PinOff, Copy, ExternalLink } from "lucide-react";
import { getFileName, getFolderPath, joinPath, stripExtension } from "@/lib/path-utils";
import { readFile, writeFile, fileExists, createDirectory, renamePath, deletePath, readDirectory } from "@/lib/tauri";
import { useAppStore } from "@/stores/app-store";

interface ContextMenuProps {
  x: number;
  y: number;
  targetPath: string;
  isDirectory: boolean;
  onClose: () => void;
  /** When present (length > 1), render a compact multi-selection menu. */
  multiPaths?: string[];
}

async function refreshTree() {
  const { currentFolder, setFileTree } = useAppStore.getState();
  if (currentFolder) {
    const tree = await readDirectory(currentFolder);
    setFileTree(tree);
  }
}

async function notSupportedToast(label: string) {
  try {
    const { toast } = await import("sonner");
    toast.message("Not yet supported", { description: label });
  } catch {
    // sonner not available — no-op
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

export function FileContextMenu({
  x,
  y,
  targetPath,
  isDirectory,
  onClose,
  multiPaths,
}: ContextMenuProps) {
  const { t } = useTranslation();
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState<"file" | "folder" | null>(null);
  const [createName, setCreateName] = useState("");

  const isMulti = !!multiPaths && multiPaths.length > 1;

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

  const handleTogglePin = () => {
    useAppStore.getState().togglePinnedFile(targetPath);
    onClose();
  };

  const handleTogglePinMulti = () => {
    if (!multiPaths) return;
    const { togglePinnedFile } = useAppStore.getState();
    for (const p of multiPaths) {
      togglePinnedFile(p);
    }
    onClose();
  };

  const handleDuplicate = async () => {
    try {
      const content = await readFile(targetPath);
      const dir = getFolderPath(targetPath);
      const name = getFileName(targetPath);
      const ext = name.includes(".") ? name.split(".").pop() : "";
      const base = stripExtension(name);
      let newName = `${base} (copy)`;
      if (ext) newName += `.${ext}`;

      let newPath = joinPath(dir, newName);
      let counter = 1;
      while (await fileExists(newPath)) {
        newName = `${base} (copy ${counter++})`;
        if (ext) newName += `.${ext}`;
        newPath = joinPath(dir, newName);
      }

      await writeFile(newPath, content);
      await refreshTree();
    } catch (err) {
      console.error("Duplicate failed:", err);
    }
    onClose();
  };

  const handleReveal = async () => {
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("reveal_path", { path: targetPath });
    } catch (err) {
      console.error("Reveal failed:", err);
    }
    onClose();
  };

  const handleDelete = async () => {
    onClose();
    try {
      const { ask } = await import("@tauri-apps/plugin-dialog");
      const confirmed = await ask(
        t("fileMenu.trashConfirm", { defaultValue: "Move “{{name}}” to the Trash?", name: fileName }),
        {
          title: "Lettera",
          kind: "warning",
          okLabel: t("fileMenu.moveToTrash", "Move to Trash"),
          cancelLabel: t("common.cancel", "Cancel"),
        },
      );
      if (!confirmed) return;
      await deletePath(targetPath);
      await refreshTree();
      const { toast } = await import("sonner");
      toast.success(t("fileMenu.movedToTrash", "Moved to Trash"), { description: fileName });
    } catch (err) {
      console.error("Delete failed:", err);
    }
  };

  const handleDeleteMulti = async () => {
    if (!multiPaths) return;
    onClose();
    try {
      const { ask } = await import("@tauri-apps/plugin-dialog");
      const confirmed = await ask(
        t("fileMenu.trashConfirmMulti", { defaultValue: "Move {{count}} items to the Trash?", count: multiPaths.length }),
        {
          title: "Lettera",
          kind: "warning",
          okLabel: t("fileMenu.moveToTrash", "Move to Trash"),
          cancelLabel: t("common.cancel", "Cancel"),
        },
      );
      if (!confirmed) return;
      for (const p of multiPaths) {
        try {
          await deletePath(p);
        } catch (err) {
          console.error("Delete failed for", p, err);
        }
      }
      await refreshTree();
      const { toast } = await import("sonner");
      toast.success(t("fileMenu.movedToTrash", "Moved to Trash"));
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
      useAppStore.getState().renameTabPath(targetPath, newPath);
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
        const { createFile } = await import("@/lib/tauri");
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

  const isPinned = useAppStore.getState().settings.pinnedFiles.includes(targetPath);

  type MenuItem = {
    label: string;
    icon: React.ReactNode;
    onClick: () => void;
    danger?: boolean;
  };

  let items: MenuItem[];

  if (isMulti) {
    // Only operations with straightforward per-path semantics.
    items = [
      {
        label: `${t("sidebar.contextMenu.delete")} (${multiPaths!.length})`,
        icon: <Trash2 size={13} />,
        onClick: handleDeleteMulti,
        danger: true,
      },
      {
        label: t("sidebar.contextMenu.pin"),
        icon: <Pin size={13} />,
        onClick: handleTogglePinMulti,
      },
      {
        label: t("sidebar.contextMenu.duplicate"),
        icon: <Copy size={13} />,
        onClick: () => {
          notSupportedToast(t("sidebar.contextMenu.duplicate"));
          onClose();
        },
      },
      {
        label: t("sidebar.contextMenu.rename"),
        icon: <Pencil size={13} />,
        onClick: () => {
          notSupportedToast(t("sidebar.contextMenu.rename"));
          onClose();
        },
      },
    ];
  } else {
    items = [
      { label: t("sidebar.contextMenu.newFile"), icon: <FilePlus size={13} />, onClick: handleNewFile },
      { label: t("sidebar.contextMenu.newFolder"), icon: <FolderPlus size={13} />, onClick: handleNewFolder },
      ...(!isDirectory
        ? [{ label: t("sidebar.contextMenu.duplicate"), icon: <Copy size={13} />, onClick: handleDuplicate }]
        : []),
      { label: t("sidebar.contextMenu.reveal"), icon: <ExternalLink size={13} />, onClick: handleReveal },
      ...(!isDirectory
        ? [
            {
              label: isPinned ? t("sidebar.contextMenu.unpin") : t("sidebar.contextMenu.pin"),
              icon: isPinned ? <PinOff size={13} /> : <Pin size={13} />,
              onClick: handleTogglePin,
            },
          ]
        : []),
      { label: t("sidebar.contextMenu.rename"), icon: <Pencil size={13} />, onClick: handleRename },
      { label: t("sidebar.contextMenu.delete"), icon: <Trash2 size={13} />, onClick: handleDelete, danger: true },
    ];
  }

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
