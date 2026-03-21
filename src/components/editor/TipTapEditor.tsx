import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Typography from "@tiptap/extension-typography";
import Underline from "@tiptap/extension-underline";
import Highlight from "@tiptap/extension-highlight";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import Superscript from "@tiptap/extension-superscript";
import Subscript from "@tiptap/extension-subscript";
import TextAlign from "@tiptap/extension-text-align";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import CharacterCount from "@tiptap/extension-character-count";
import { TextStyle } from "@tiptap/extension-text-style";
import { Color } from "@tiptap/extension-color";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import { common, createLowlight } from "lowlight";
import { MathBlock } from "./extensions/MathBlock";
import { Callout } from "./extensions/Callout";
import { FootnoteRef, FootnoteContent, FootnoteRenumber } from "./extensions/Footnote";
import { ImageDrop } from "./extensions/ImageDrop";
import "katex/dist/katex.min.css";
import { useAppStore } from "@/stores/app-store";
import { useEffect, useCallback, useState, useRef, useMemo } from "react";
import { useAutoSave } from "@/hooks/useAutoSave";
import { writeFile } from "@/lib/tauri";
import { htmlToMarkdown } from "@/lib/markdown";
import { NEW_FILE, getFileName, stripExtension } from "@/lib/path-utils";
import { save as saveDialog } from "@tauri-apps/plugin-dialog";
import { BubbleToolbar } from "./BubbleToolbar";
import { FindReplace } from "./FindReplace";
import { CommandPalette } from "./CommandPalette";
import { StatusBar } from "./StatusBar";
import { FONT_FAMILIES, LINE_HEIGHT_VALUES, EDITOR_WIDTH_VALUES } from "@/lib/themes";

const lowlight = createLowlight(common);

interface TipTapEditorProps {
  content?: string;
  onUpdate?: (content: string) => void;
}

export function TipTapEditor({ content = "", onUpdate }: TipTapEditorProps) {
  const setUnsaved = useAppStore((s) => s.setUnsaved);
  const setEditor = useAppStore((s) => s.setEditor);
  const typewriterMode = useAppStore((s) => s.typewriterMode);
  const fontSize = useAppStore((s) => s.settings.fontSize);
  const spellcheck = useAppStore((s) => s.settings.spellcheck);
  const fontFamily = useAppStore((s) => s.settings.fontFamily);
  const lineHeight = useAppStore((s) => s.settings.lineHeight);
  const editorWidth = useAppStore((s) => s.settings.editorWidth);
  const paragraphIndent = useAppStore((s) => s.settings.paragraphIndent);
  const [findVisible, setFindVisible] = useState(false);
  const [findShowReplace, setFindShowReplace] = useState(false);
  const [commandPaletteVisible, setCommandPaletteVisible] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const editorStyles = useMemo(() => {
    const font = FONT_FAMILIES.find((f) => f.id === fontFamily);
    return {
      fontFamily: font?.css ?? "Literata, Georgia, serif",
      fontSize: `${fontSize}px`,
      lineHeight: LINE_HEIGHT_VALUES[lineHeight] ?? 1.6,
      maxWidth: EDITOR_WIDTH_VALUES[editorWidth] ?? "65ch",
    };
  }, [fontFamily, fontSize, lineHeight, editorWidth]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        codeBlock: false,
        horizontalRule: {
          HTMLAttributes: {
            class: "lettera-hr",
          },
        },
      }),
      Placeholder.configure({
        placeholder: "Start writing...",
        emptyEditorClass: "is-editor-empty",
      }),
      Typography,
      Underline,
      Highlight.configure({ multicolor: true }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: "lettera-link",
        },
      }),
      Image.configure({
        inline: false,
        allowBase64: true,
      }),
      Superscript,
      Subscript,
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      CharacterCount,
      TextStyle,
      Color,
      Table.configure({
        resizable: true,
        HTMLAttributes: {
          class: "lettera-table",
        },
      }),
      TableRow,
      TableCell,
      TableHeader,
      CodeBlockLowlight.configure({
        lowlight,
        HTMLAttributes: {
          class: "lettera-code-block",
        },
      }),
      MathBlock,
      Callout,
      FootnoteRef,
      FootnoteContent,
      FootnoteRenumber,
      ImageDrop,
    ],
    content,
    editorProps: {
      attributes: {
        class:
          "prose prose-lg max-w-none focus:outline-none min-h-[calc(100vh-8rem)]",
        spellcheck: spellcheck ? "true" : "false",
      },
    },
    onUpdate: ({ editor: e }) => {
      setUnsaved(true);
      onUpdate?.(e.getHTML());
    },
  });

  // Register editor instance in store
  useEffect(() => {
    setEditor(editor);
    return () => setEditor(null);
  }, [editor, setEditor]);

  // Auto-save
  const getContent = useCallback(() => {
    return editor?.getHTML() ?? "";
  }, [editor]);

  useAutoSave(getContent);

  // Typewriter mode: scroll cursor to center, throttled via rAF
  useEffect(() => {
    if (!editor || !typewriterMode || !scrollRef.current) return;

    let rafId: number | null = null;

    const handleSelectionUpdate = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        const { view } = editor;
        const { from } = view.state.selection;
        const coords = view.coordsAtPos(from);
        const container = scrollRef.current;
        if (!container) return;

        const containerRect = container.getBoundingClientRect();
        const cursorRelative = coords.top - containerRect.top;
        const centerOffset = containerRect.height / 2;
        const scrollDelta = cursorRelative - centerOffset;

        container.scrollBy({ top: scrollDelta, behavior: "instant" });
      });
    };

    editor.on("selectionUpdate", handleSelectionUpdate);
    return () => {
      editor.off("selectionUpdate", handleSelectionUpdate);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [editor, typewriterMode]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!editor) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;

      // Ctrl+N: New tab
      if (mod && e.key === "n") {
        e.preventDefault();
        useAppStore.getState().newFile();
      }
      // Ctrl+W: Close current tab
      if (mod && e.key === "w") {
        e.preventDefault();
        const { activeTabId } = useAppStore.getState();
        if (activeTabId) useAppStore.getState().closeTab(activeTabId);
      }
      // Ctrl+F: Find
      if (mod && e.key === "f" && !e.shiftKey) {
        e.preventDefault();
        setFindShowReplace(false);
        setFindVisible(true);
      }
      // Ctrl+H: Find & Replace
      if (mod && e.key === "h") {
        e.preventDefault();
        setFindShowReplace(true);
        setFindVisible(true);
      }
      // Ctrl+K: Command Palette
      if (mod && e.key === "k") {
        e.preventDefault();
        setCommandPaletteVisible((v) => !v);
      }
      // Ctrl+/: Keyboard Shortcuts
      if (mod && e.key === "/") {
        e.preventDefault();
        useAppStore.getState().setShortcutsOpen(true);
      }
      // Ctrl+Shift+S: Strikethrough
      if (mod && e.shiftKey && e.key === "S") {
        e.preventDefault();
        editor.chain().focus().toggleStrike().run();
      }
      // Ctrl+Shift+H: Highlight (only when find is not visible)
      if (mod && e.shiftKey && e.key === "H" && !findVisible) {
        e.preventDefault();
        editor.chain().focus().toggleHighlight().run();
      }
      // Ctrl+S: Save
      if (mod && e.key === "s" && !e.shiftKey) {
        e.preventDefault();
        const { currentFile, setUnsaved: storeSetUnsaved, setCurrentFile: storeSetFile, setDocumentTitle: storeSetTitle } = useAppStore.getState();
        if (currentFile && currentFile !== NEW_FILE) {
          const markdown = htmlToMarkdown(editor.getHTML());
          writeFile(currentFile, markdown).then(() => {
            storeSetUnsaved(false);
          });
        } else {
          // Save As for new files
          saveDialog({
            filters: [{ name: "Markdown", extensions: ["md"] }],
            defaultPath: "untitled.md",
          }).then((path) => {
            if (path) {
              const markdown = htmlToMarkdown(editor.getHTML());
              writeFile(path, markdown).then(() => {
                storeSetFile(path);
                const name = getFileName(path);
                storeSetTitle(stripExtension(name));
                storeSetUnsaved(false);
              });
            }
          });
        }
      }
      // Ctrl+Shift+D: Duplicate line/selection
      if (mod && e.shiftKey && e.key === "D") {
        e.preventDefault();
        const { from, to } = editor.state.selection;
        const text = editor.state.doc.textBetween(from, to, "\n");
        if (text) {
          editor.chain().focus().insertContentAt(to, text).run();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [editor, findVisible]);

  const handleEditorClick = useCallback(() => {
    editor?.chain().focus().run();
  }, [editor]);

  if (!editor) return null;

  return (
    <div className="flex-1 flex flex-col min-h-0 relative">
      <FindReplace
        editor={editor}
        visible={findVisible}
        onClose={() => setFindVisible(false)}
        showReplace={findShowReplace}
      />
      <CommandPalette
        editor={editor}
        visible={commandPaletteVisible}
        onClose={() => setCommandPaletteVisible(false)}
      />
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto scrollbar-auto-hide cursor-text"
        onClick={handleEditorClick}
      >
        <div
          className={`mx-auto px-8 py-12 ${paragraphIndent === "first-line" ? "indent-paragraphs" : ""}`}
          style={editorStyles}
        >
          <BubbleToolbar editor={editor} />
          <EditorContent editor={editor} />
        </div>
      </div>
      <StatusBar editor={editor} />
    </div>
  );
}
