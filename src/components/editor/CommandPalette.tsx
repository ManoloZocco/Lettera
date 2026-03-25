import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { motion, AnimatePresence } from "framer-motion";
import { useAppStore } from "@/stores/app-store";
import {
  Bold, Italic, Underline, Strikethrough, Code, Highlighter,
  Heading1, Heading2, Heading3, List, ListOrdered, Quote,
  Settings, AlignCenter, Eye, Maximize, PanelLeft,
  FileText, Search, Replace, Minus, Download, Keyboard, LayoutTemplate,
  Bug,
} from "lucide-react";
import type { Editor } from "@tiptap/react";
import { save as saveDialog } from "@tauri-apps/plugin-dialog";
import { writeFile, writeBinaryFile } from "@/lib/tauri";
import { htmlToMarkdown, markdownToHtml } from "@/lib/markdown";
import { exportHtml, exportPdf, exportDocx } from "@/lib/export";
import { DEFAULT_CARD_SETTINGS } from "@/components/card-mode/types";
import { serializeCardDocument, parseCardDocument } from "@/components/card-mode/useCardDocument";
import { buildCrashReport, formatCrashReportForClipboard } from "@/lib/crash-reporter";

interface Command {
  id: string;
  label: string;
  shortcut?: string;
  icon: React.ReactNode;
  category: string;
  action: (editor: Editor) => void;
}

/** Module-level command definitions — built once, never reconstructed */
const COMMANDS_DEF = [
  // Formatting
  { id: "bold", labelKey: "toolbar.bold", shortcut: "Ctrl+B", icon: <Bold size={14} />, categoryKey: "command.category.format", action: (e: Editor) => e.chain().focus().toggleBold().run() },
  { id: "italic", labelKey: "toolbar.italic", shortcut: "Ctrl+I", icon: <Italic size={14} />, categoryKey: "command.category.format", action: (e: Editor) => e.chain().focus().toggleItalic().run() },
  { id: "underline", labelKey: "toolbar.underline", shortcut: "Ctrl+U", icon: <Underline size={14} />, categoryKey: "command.category.format", action: (e: Editor) => e.chain().focus().toggleUnderline().run() },
  { id: "strike", labelKey: "toolbar.strikethrough", shortcut: "Ctrl+Shift+S", icon: <Strikethrough size={14} />, categoryKey: "command.category.format", action: (e: Editor) => e.chain().focus().toggleStrike().run() },
  { id: "code", labelKey: "toolbar.code", shortcut: "Ctrl+E", icon: <Code size={14} />, categoryKey: "command.category.format", action: (e: Editor) => e.chain().focus().toggleCode().run() },
  { id: "highlight", labelKey: "toolbar.highlight", shortcut: "Ctrl+Shift+H", icon: <Highlighter size={14} />, categoryKey: "command.category.format", action: (e: Editor) => e.chain().focus().toggleHighlight().run() },

  // Headings
  { id: "h1", labelKey: "toolbar.h1", shortcut: "Ctrl+Alt+1", icon: <Heading1 size={14} />, categoryKey: "command.category.heading", action: (e: Editor) => e.chain().focus().toggleHeading({ level: 1 }).run() },
  { id: "h2", labelKey: "toolbar.h2", shortcut: "Ctrl+Alt+2", icon: <Heading2 size={14} />, categoryKey: "command.category.heading", action: (e: Editor) => e.chain().focus().toggleHeading({ level: 2 }).run() },
  { id: "h3", labelKey: "toolbar.h3", shortcut: "Ctrl+Alt+3", icon: <Heading3 size={14} />, categoryKey: "command.category.heading", action: (e: Editor) => e.chain().focus().toggleHeading({ level: 3 }).run() },

  // Blocks
  { id: "bullet-list", labelKey: "toolbar.bulletList", icon: <List size={14} />, categoryKey: "command.category.block", action: (e: Editor) => e.chain().focus().toggleBulletList().run() },
  { id: "ordered-list", labelKey: "toolbar.orderedList", icon: <ListOrdered size={14} />, categoryKey: "command.category.block", action: (e: Editor) => e.chain().focus().toggleOrderedList().run() },
  { id: "blockquote", labelKey: "toolbar.blockquote", icon: <Quote size={14} />, categoryKey: "command.category.block", action: (e: Editor) => e.chain().focus().toggleBlockquote().run() },
  { id: "hr", labelKey: "toolbar.horizontalRule", icon: <Minus size={14} />, categoryKey: "command.category.block", action: (e: Editor) => e.chain().focus().setHorizontalRule().run() },
  { id: "code-block", labelKey: "toolbar.codeBlock", icon: <Code size={14} />, categoryKey: "command.category.block", action: (e: Editor) => e.chain().focus().toggleCodeBlock().run() },

  // Writing modes
  { id: "typewriter", labelKey: "command.toggleTypewriter", icon: <AlignCenter size={14} />, categoryKey: "command.category.view", action: () => useAppStore.getState().toggleTypewriterMode() },
  { id: "focus", labelKey: "command.toggleFocus", icon: <Eye size={14} />, categoryKey: "command.category.view", action: () => useAppStore.getState().toggleFocusMode() },
  { id: "distraction-free", labelKey: "command.toggleDistractionFree", icon: <Maximize size={14} />, categoryKey: "command.category.view", action: () => useAppStore.getState().toggleDistractionFree() },
  { id: "sidebar", labelKey: "command.toggleSidebar", icon: <PanelLeft size={14} />, categoryKey: "command.category.view", action: () => useAppStore.getState().toggleSidebar() },
  { id: "card-mode", labelKey: "cardMode.toggle", icon: <LayoutTemplate size={14} />, categoryKey: "command.category.view", action: (editor: Editor) => {
    const store = useAppStore.getState();
    const { tabs, activeTabId } = store;
    const tab = tabs.find((t) => t.id === activeTabId);
    if (!tab) return;

    // For activation, get content from the live editor (tab.content may be stale)
    const currentContent = tab.isCardMode ? tab.content : (editor ? editor.getHTML() : tab.content);
    if (!currentContent || currentContent.startsWith("__IMAGE__")) return;

    if (tab.isCardMode) {
      // Deactivate: raw markdown → parse body (strip frontmatter) → HTML
      const doc = parseCardDocument(tab.content);
      const bodyMd = doc.slides.map((s) => {
        // slides already have HTML content from parseCardDocument
        return htmlToMarkdown(s.content);
      }).join("\n\n");
      const html = markdownToHtml(bodyMd);
      store.setActiveCardSettings(null);
      store.setFileContent(html);
      useAppStore.setState((s) => ({
        tabs: s.tabs.map((t) =>
          t.id === activeTabId ? { ...t, content: html, isCardMode: false } : t
        ),
      }));
      // Sync editor content
      if (editor) {
        editor.commands.setContent(html);
      }
    } else {
      // Activate: current HTML → wrap as single card document with default settings
      const html = editor ? editor.getHTML() : tab.content;
      const doc = {
        settings: DEFAULT_CARD_SETTINGS,
        slides: [{ id: crypto.randomUUID(), content: html }],
      };
      const raw = serializeCardDocument(doc);
      // Set activeCardSettings AND update tab atomically so CardModeView
      // never sees null settings on first render
      store.setActiveCardSettings(DEFAULT_CARD_SETTINGS);
      useAppStore.setState((s) => ({
        tabs: s.tabs.map((t) =>
          t.id === activeTabId ? { ...t, content: raw, isCardMode: true } : t
        ),
      }));
    }
  }},

  // App actions
  { id: "new-file", labelKey: "command.newDocument", shortcut: "Ctrl+N", icon: <FileText size={14} />, categoryKey: "command.category.file", action: () => useAppStore.getState().newFile() },
  { id: "settings", labelKey: "command.openSettings", icon: <Settings size={14} />, categoryKey: "command.category.app", action: () => useAppStore.getState().setSettingsOpen(true) },
  { id: "shortcuts", labelKey: "command.keyboardShortcuts", shortcut: "Ctrl+/", icon: <Keyboard size={14} />, categoryKey: "command.category.app", action: () => useAppStore.getState().setShortcutsOpen(true) },
  { id: "crash-report", labelKey: "command.copyCrashReport", icon: <Bug size={14} />, categoryKey: "command.category.app", action: () => {
    buildCrashReport().then((report) => {
      const text = formatCrashReportForClipboard(report);
      navigator.clipboard.writeText(text);
    });
  }},
  { id: "find", labelKey: "command.find", shortcut: "Ctrl+F", icon: <Search size={14} />, categoryKey: "command.category.edit", action: () => { /* handled via keyboard event */ } },
  { id: "replace", labelKey: "command.findReplace", shortcut: "Ctrl+H", icon: <Replace size={14} />, categoryKey: "command.category.edit", action: () => { /* handled via keyboard event */ } },

  // Export
  { id: "export-md", labelKey: "command.exportMarkdown", icon: <Download size={14} />, categoryKey: "command.category.export", action: (editor: Editor) => {
    const title = useAppStore.getState().documentTitle;
    const md = htmlToMarkdown(editor.getHTML());
    saveDialog({ filters: [{ name: "Markdown", extensions: ["md"] }], defaultPath: `${title}.md` })
      .then((path) => { if (path) writeFile(path, md); });
  }},
  { id: "export-html", labelKey: "command.exportHTML", icon: <Download size={14} />, categoryKey: "command.category.export", action: (editor: Editor) => {
    const title = useAppStore.getState().documentTitle;
    const html = exportHtml(editor, title);
    saveDialog({ filters: [{ name: "HTML", extensions: ["html"] }], defaultPath: `${title}.html` })
      .then((path) => { if (path) writeFile(path, html); });
  }},
  { id: "export-pdf", labelKey: "command.exportPDF", icon: <Download size={14} />, categoryKey: "command.category.export", action: (editor: Editor) => {
    const title = useAppStore.getState().documentTitle;
    const settings = useAppStore.getState().settings;
    exportPdf(editor, title, {
      margins: settings.exportPdfMargins,
      fontSizePt: settings.exportPdfFontSizePt,
      lineSpacing: settings.exportPdfLineSpacing,
    });
  }},
  { id: "export-docx", labelKey: "command.exportWord", icon: <Download size={14} />, categoryKey: "command.category.export", action: (editor: Editor) => {
    const title = useAppStore.getState().documentTitle;
    exportDocx(editor, title).then((buffer) => {
      saveDialog({ filters: [{ name: "Word Document", extensions: ["docx"] }], defaultPath: `${title}.docx` })
        .then((path) => { if (path) writeBinaryFile(path, buffer); });
    });
  }},
] as const;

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
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const COMMANDS: Command[] = useMemo(() =>
    COMMANDS_DEF.map((def) => ({
      id: def.id,
      label: t(def.labelKey),
      shortcut: "shortcut" in def ? def.shortcut : undefined,
      icon: def.icon,
      category: t(def.categoryKey),
      action: def.action as (editor: Editor) => void,
    })),
  [t]);

  const filtered = useMemo(() => {
    if (!query.trim()) return COMMANDS;
    return COMMANDS.filter(
      (cmd) => fuzzyMatch(cmd.label, query) || fuzzyMatch(cmd.category, query)
    );
  }, [query, COMMANDS]);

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
              <Search size={14} className="text-muted-foreground/50 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedIndex(0);
                }}
                onKeyDown={handleKeyDown}
                placeholder={t("command.placeholder")}
                className="flex-1 bg-transparent text-sm text-foreground outline-hidden placeholder:text-muted-foreground/40"
              />
              <kbd className="text-[10px] text-muted-foreground/40 bg-foreground/5 px-1.5 py-0.5 rounded border border-border">
                {t("command.esc")}
              </kbd>
            </div>

            {/* Results */}
            <div ref={listRef} className="max-h-[300px] overflow-y-auto py-1">
              {filtered.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-muted-foreground/50">
                  {t("command.empty")}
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
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:bg-foreground/5"
                    }`}
                  >
                    <span className="shrink-0 opacity-60">{cmd.icon}</span>
                    <span className="flex-1 text-xs">{cmd.label}</span>
                    <span className="text-[10px] text-muted-foreground/40">{cmd.category}</span>
                    {cmd.shortcut && (
                      <kbd className="text-[10px] text-muted-foreground/30 bg-foreground/5 px-1.5 py-0.5 rounded border border-border">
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
