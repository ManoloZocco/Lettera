import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAppStore } from "@/stores/app-store";
import { X } from "lucide-react";

interface ShortcutEntry {
  keys: string;
  description: string;
}

interface ShortcutGroup {
  title: string;
  shortcuts: ShortcutEntry[];
}

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: "File",
    shortcuts: [
      { keys: "Ctrl+N", description: "New document" },
      { keys: "Ctrl+S", description: "Save" },
      { keys: "Ctrl+K", description: "Command palette" },
      { keys: "Ctrl+/", description: "Keyboard shortcuts" },
    ],
  },
  {
    title: "Edit",
    shortcuts: [
      { keys: "Ctrl+Z", description: "Undo" },
      { keys: "Ctrl+Shift+Z", description: "Redo" },
      { keys: "Ctrl+F", description: "Find" },
      { keys: "Ctrl+H", description: "Find & Replace" },
      { keys: "Ctrl+Shift+D", description: "Duplicate selection" },
    ],
  },
  {
    title: "Format",
    shortcuts: [
      { keys: "Ctrl+B", description: "Bold" },
      { keys: "Ctrl+I", description: "Italic" },
      { keys: "Ctrl+U", description: "Underline" },
      { keys: "Ctrl+Shift+S", description: "Strikethrough" },
      { keys: "Ctrl+E", description: "Inline code" },
      { keys: "Ctrl+Shift+H", description: "Highlight" },
    ],
  },
  {
    title: "Headings",
    shortcuts: [
      { keys: "Ctrl+Alt+1", description: "Heading 1" },
      { keys: "Ctrl+Alt+2", description: "Heading 2" },
      { keys: "Ctrl+Alt+3", description: "Heading 3" },
    ],
  },
  {
    title: "View",
    shortcuts: [
      { keys: "Ctrl+\\", description: "Toggle sidebar" },
    ],
  },
];

function Kbd({ children }: { children: string }) {
  const parts = children.split("+");
  return (
    <span className="flex items-center gap-0.5">
      {parts.map((part, i) => (
        <span key={i}>
          {i > 0 && <span className="text-foreground-secondary/20 mx-0.5">+</span>}
          <kbd className="inline-block min-w-[20px] text-center text-[10px] px-1.5 py-0.5 rounded border border-border bg-foreground/5 text-foreground-secondary/60 font-mono">
            {part}
          </kbd>
        </span>
      ))}
    </span>
  );
}

export function ShortcutsPanel() {
  const shortcutsOpen = useAppStore((s) => s.shortcutsOpen);
  const setShortcutsOpen = useAppStore((s) => s.setShortcutsOpen);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!shortcutsOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShortcutsOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [shortcutsOpen, setShortcutsOpen]);

  return (
    <AnimatePresence>
      {shortcutsOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-center justify-center"
        >
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/30 backdrop-blur-sm"
            onClick={() => setShortcutsOpen(false)}
          />

          {/* Panel */}
          <motion.div
            ref={panelRef}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="relative z-10 w-full max-w-lg max-h-[70vh] bg-background rounded-xl border border-border shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-border shrink-0">
              <h2 className="text-sm font-medium text-foreground">Keyboard Shortcuts</h2>
              <button
                onClick={() => setShortcutsOpen(false)}
                className="p-1 rounded-md hover:bg-foreground/10 transition-colors text-foreground-secondary hover:text-foreground"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {SHORTCUT_GROUPS.map((group) => (
                <div key={group.title}>
                  <h3 className="text-xs font-medium text-foreground-secondary uppercase tracking-wider mb-2">
                    {group.title}
                  </h3>
                  <div className="space-y-1">
                    {group.shortcuts.map((shortcut) => (
                      <div
                        key={shortcut.keys}
                        className="flex items-center justify-between py-1"
                      >
                        <span className="text-xs text-foreground-secondary">{shortcut.description}</span>
                        <Kbd>{shortcut.keys}</Kbd>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
