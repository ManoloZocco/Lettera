import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAppStore } from "@/stores/app-store";
import {
  Bold, Italic, Underline, Strikethrough, Code, Highlighter,
  Heading1, Heading2, Heading3, List, ListOrdered, Quote,
  Settings, AlignCenter, Eye, Maximize, PanelLeft,
  FileText, Search, Replace, Minus, Download, Keyboard,
} from "lucide-react";
import type { Editor } from "@tiptap/react";
import { save as saveDialog } from "@tauri-apps/plugin-dialog";
import { writeFile, writeBinaryFile } from "@/lib/tauri";
import { htmlToMarkdown } from "@/lib/markdown";
import { exportHtml, exportPdf, exportDocx } from "@/lib/export";

interface Command {
  id: string;
  label: string;
  shortcut?: string;
  icon: React.ReactNode;
  category: string;
  action: (editor: Editor) => void;
}

/** Module-level command definitions — built once, never reconstructed */
const COMMANDS: Command[] = [
  // Formatting
  { id: "bold", label: "Bold", shortcut: "Ctrl+B", icon: <Bold size={14} />, category: "Format", action: (e) => e.chain().focus().toggleBold().run() },
  { id: "italic", label: "Italic", shortcut: "Ctrl+I", icon: <Italic size={14} />, category: "Format", action: (e) => e.chain().focus().toggleItalic().run() },
  { id: "underline", label: "Underline", shortcut: "Ctrl+U", icon: <Underline size={14} />, category: "Format", action: (e) => e.chain().focus().toggleUnderline().run() },
  { id: "strike", label: "Strikethrough", shortcut: "Ctrl+Shift+S", icon: <Strikethrough size={14} />, category: "Format", action: (e) => e.chain().focus().toggleStrike().run() },
  { id: "code", label: "Inline Code", shortcut: "Ctrl+E", icon: <Code size={14} />, category: "Format", action: (e) => e.chain().focus().toggleCode().run() },
  { id: "highlight", label: "Highlight", shortcut: "Ctrl+Shift+H", icon: <Highlighter size={14} />, category: "Format", action: (e) => e.chain().focus().toggleHighlight().run() },

  // Headings
  { id: "h1", label: "Heading 1", shortcut: "Ctrl+Alt+1", icon: <Heading1 size={14} />, category: "Heading", action: (e) => e.chain().focus().toggleHeading({ level: 1 }).run() },
  { id: "h2", label: "Heading 2", shortcut: "Ctrl+Alt+2", icon: <Heading2 size={14} />, category: "Heading", action: (e) => e.chain().focus().toggleHeading({ level: 2 }).run() },
  { id: "h3", label: "Heading 3", shortcut: "Ctrl+Alt+3", icon: <Heading3 size={14} />, category: "Heading", action: (e) => e.chain().focus().toggleHeading({ level: 3 }).run() },

  // Blocks
  { id: "bullet-list", label: "Bullet List", icon: <List size={14} />, category: "Block", action: (e) => e.chain().focus().toggleBulletList().run() },
  { id: "ordered-list", label: "Numbered List", icon: <ListOrdered size={14} />, category: "Block", action: (e) => e.chain().focus().toggleOrderedList().run() },
  { id: "blockquote", label: "Blockquote", icon: <Quote size={14} />, category: "Block", action: (e) => e.chain().focus().toggleBlockquote().run() },
  { id: "hr", label: "Horizontal Rule", icon: <Minus size={14} />, category: "Block", action: (e) => e.chain().focus().setHorizontalRule().run() },
  { id: "code-block", label: "Code Block", icon: <Code size={14} />, category: "Block", action: (e) => e.chain().focus().toggleCodeBlock().run() },

  // Writing modes
  { id: "typewriter", label: "Toggle Typewriter Mode", icon: <AlignCenter size={14} />, category: "View", action: () => useAppStore.getState().toggleTypewriterMode() },
  { id: "focus", label: "Toggle Focus Mode", icon: <Eye size={14} />, category: "View", action: () => useAppStore.getState().toggleFocusMode() },
  { id: "distraction-free", label: "Toggle Distraction-Free", icon: <Maximize size={14} />, category: "View", action: () => useAppStore.getState().toggleDistractionFree() },
  { id: "sidebar", label: "Toggle Sidebar", icon: <PanelLeft size={14} />, category: "View", action: () => useAppStore.getState().toggleSidebar() },

  // App actions
  { id: "new-file", label: "New Document", shortcut: "Ctrl+N", icon: <FileText size={14} />, category: "File", action: () => useAppStore.getState().newFile() },
  { id: "settings", label: "Open Settings", icon: <Settings size={14} />, category: "App", action: () => useAppStore.getState().setSettingsOpen(true) },
  { id: "shortcuts", label: "Keyboard Shortcuts", shortcut: "Ctrl+/", icon: <Keyboard size={14} />, category: "App", action: () => useAppStore.getState().setShortcutsOpen(true) },
  { id: "find", label: "Find", shortcut: "Ctrl+F", icon: <Search size={14} />, category: "Edit", action: () => { /* handled via keyboard event */ } },
  { id: "replace", label: "Find & Replace", shortcut: "Ctrl+H", icon: <Replace size={14} />, category: "Edit", action: () => { /* handled via keyboard event */ } },

  // Export
  { id: "export-md", label: "Export as Markdown", icon: <Download size={14} />, category: "Export", action: (editor) => {
    const title = useAppStore.getState().documentTitle;
    const md = htmlToMarkdown(editor.getHTML());
    saveDialog({ filters: [{ name: "Markdown", extensions: ["md"] }], defaultPath: `${title}.md` })
      .then((path) => { if (path) writeFile(path, md); });
  }},
  { id: "export-html", label: "Export as HTML", icon: <Download size={14} />, category: "Export", action: (editor) => {
    const title = useAppStore.getState().documentTitle;
    const html = exportHtml(editor, title);
    saveDialog({ filters: [{ name: "HTML", extensions: ["html"] }], defaultPath: `${title}.html` })
      .then((path) => { if (path) writeFile(path, html); });
  }},
  { id: "export-pdf", label: "Export as PDF", icon: <Download size={14} />, category: "Export", action: (editor) => {
    const title = useAppStore.getState().documentTitle;
    exportPdf(editor, title);
  }},
  { id: "export-docx", label: "Export as Word", icon: <Download size={14} />, category: "Export", action: (editor) => {
    const title = useAppStore.getState().documentTitle;
    exportDocx(editor, title).then((buffer) => {
      saveDialog({ filters: [{ name: "Word Document", extensions: ["docx"] }], defaultPath: `${title}.docx` })
        .then((path) => { if (path) writeBinaryFile(path, buffer); });
    });
  }},
];

function fuzzyMatch(text: string, query: string): boolean {
  const lower = text.toLowerCase();
  const q = query.toLowerCase();
  let qi = 0;
  for (let i = 0; i < lower.length && qi < q.length; i++) {
    if (lower[i] === q[qi]) qi++;
  }
  return qi === q.length;
}

interface CommandPaletteProps {
  visible: boolean;
  onClose: () => void;
  editor: Editor | null;
}

export function CommandPalette({ visible, onClose, editor }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    if (!query.trim()) return COMMANDS;
    return COMMANDS.filter(
      (cmd) => fuzzyMatch(cmd.label, query) || fuzzyMatch(cmd.category, query)
    );
  }, [query]);

  // Reset on open
  useEffect(() => {
    if (visible) {
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [visible]);

  const executeCommand = useCallback((cmd: Command) => {
    onClose();
    if (editor) cmd.action(editor);
  }, [editor, onClose]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setSelectedIndex((i) => Math.min(i + 1, filtered.length - 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setSelectedIndex((i) => Math.max(i - 1, 0));
        break;
      case "Enter":
        e.preventDefault();
        if (filtered[selectedIndex]) executeCommand(filtered[selectedIndex]);
        break;
      case "Escape":
        e.preventDefault();
        onClose();
        break;
    }
  }, [filtered, selectedIndex, executeCommand, onClose]);

  // Scroll selected item into view
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const item = list.children[selectedIndex] as HTMLElement;
    if (item) item.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.1 }}
          className="fixed inset-0 z-[60] flex items-start justify-center pt-[20vh]"
        >
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/20 backdrop-blur-sm" onClick={onClose} />

          {/* Palette */}
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 500, damping: 35 }}
            className="relative z-10 w-full max-w-[440px] bg-background border border-border rounded-xl shadow-2xl overflow-hidden"
          >
            {/* Search input */}
            <div className="flex items-center gap-2 px-4 py-3 border-b border-border">
              <Search size={14} className="text-foreground-secondary/50 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedIndex(0);
                }}
                onKeyDown={handleKeyDown}
                placeholder="Type a command..."
                className="flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-foreground-secondary/40"
              />
              <kbd className="text-[10px] text-foreground-secondary/40 bg-foreground/5 px-1.5 py-0.5 rounded border border-border">
                ESC
              </kbd>
            </div>

            {/* Results */}
            <div ref={listRef} className="max-h-[300px] overflow-y-auto py-1">
              {filtered.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-foreground-secondary/50">
                  No commands found
                </div>
              ) : (
                filtered.map((cmd, i) => (
                  <button
                    key={cmd.id}
                    onClick={() => executeCommand(cmd)}
                    onMouseMove={() => {
                      if (i !== selectedIndex) setSelectedIndex(i);
                    }}
                    className={`w-full flex items-center gap-3 px-4 py-2 text-left transition-colors ${
                      i === selectedIndex
                        ? "bg-accent/10 text-accent"
                        : "text-foreground-secondary hover:bg-foreground/5"
                    }`}
                  >
                    <span className="shrink-0 opacity-60">{cmd.icon}</span>
                    <span className="flex-1 text-xs">{cmd.label}</span>
                    <span className="text-[10px] text-foreground-secondary/40">{cmd.category}</span>
                    {cmd.shortcut && (
                      <kbd className="text-[10px] text-foreground-secondary/30 bg-foreground/5 px-1.5 py-0.5 rounded border border-border">
                        {cmd.shortcut}
                      </kbd>
                    )}
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
