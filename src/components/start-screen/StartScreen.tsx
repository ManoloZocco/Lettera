import { motion } from "framer-motion";
import { useAppStore } from "@/stores/app-store";
import { FilePlus, FolderOpen, FileText, Clock } from "lucide-react";

export function StartScreen() {
  const recentFiles = useAppStore((s) => s.settings.recentFiles);
  const setCurrentFile = useAppStore((s) => s.setCurrentFile);
  const setDocumentTitle = useAppStore((s) => s.setDocumentTitle);

  const handleNewDocument = () => {
    setCurrentFile("__new__");
    setDocumentTitle("Untitled");
  };

  const handleOpenFile = async () => {
    try {
      const { openFileDialog } = await import("@/lib/tauri");
      const path = await openFileDialog();
      if (path) {
        setCurrentFile(path);
        const name = path.split(/[/\\]/).pop() ?? "Untitled";
        setDocumentTitle(name.replace(/\.[^.]+$/, ""));
      }
    } catch {
      // Dev mode fallback
      handleNewDocument();
    }
  };

  const setCurrentFolder = useAppStore((s) => s.setCurrentFolder);
  const setFileTree = useAppStore((s) => s.setFileTree);

  const handleOpenFolder = async () => {
    try {
      const { openFolderDialog, readDirectory } = await import("@/lib/tauri");
      const path = await openFolderDialog();
      if (path) {
        setCurrentFolder(path);
        const tree = await readDirectory(path);
        setFileTree(tree);
      }
    } catch {
      // Dev mode fallback
    }
  };

  const handleRecentFile = (path: string, name: string) => {
    setCurrentFile(path);
    setDocumentTitle(name.replace(/\.[^.]+$/, ""));
  };

  const actions = [
    { icon: FilePlus, label: "New Document", onClick: handleNewDocument },
    { icon: FileText, label: "Open File", onClick: handleOpenFile },
    { icon: FolderOpen, label: "Open Folder", onClick: handleOpenFolder },
  ];

  return (
    <div className="flex-1 flex items-center justify-center pb-16">
      <div className="max-w-md w-full px-8">
        {/* App name */}
        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05, type: "spring", stiffness: 300, damping: 30 }}
          className="text-2xl font-serif font-light text-foreground text-center mb-10 tracking-wide"
        >
          Lettera
        </motion.h1>

        {/* Action cards */}
        <div className="flex gap-4 mb-10">
          {actions.map((action, i) => (
            <motion.button
              key={action.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: 0.1 + i * 0.05,
                type: "spring",
                stiffness: 300,
                damping: 30,
              }}
              onClick={action.onClick}
              className="flex-1 flex flex-col items-center gap-3 py-6 px-5 rounded-xl border border-border bg-background hover:bg-background-secondary hover:border-foreground/10 transition-colors group"
            >
              <action.icon
                size={24}
                strokeWidth={1.5}
                className="text-foreground-secondary group-hover:text-foreground transition-colors"
              />
              <span className="text-sm text-foreground-secondary group-hover:text-foreground transition-colors">
                {action.label}
              </span>
            </motion.button>
          ))}
        </div>

        {/* Recent files */}
        {recentFiles.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
          >
            <div className="flex items-center gap-1.5 mb-3">
              <Clock size={12} className="text-foreground-secondary/50" />
              <span className="text-xs text-foreground-secondary/50 uppercase tracking-wider">
                Recent
              </span>
            </div>
            <div className="space-y-0.5">
              {recentFiles.map((file) => (
                <button
                  key={file.path}
                  onClick={() => handleRecentFile(file.path, file.name)}
                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left hover:bg-foreground/5 transition-colors group"
                >
                  <FileText
                    size={14}
                    className="text-foreground-secondary/40 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-foreground truncate">
                      {file.name}
                    </p>
                    <p className="text-[10px] text-foreground-secondary/50 truncate">
                      {file.folderPath}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
