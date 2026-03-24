import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Typography from "@tiptap/extension-typography";
import Underline from "@tiptap/extension-underline";
import Highlight from "@tiptap/extension-highlight";
import Link from "@tiptap/extension-link";
import { ImageWithRelativeSrc } from "./extensions/ImageWithRelativeSrc";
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
import { SnippetExpander } from "./extensions/SnippetExpander";
import "katex/dist/katex.min.css";
import { useAppStore } from "@/stores/app-store";
import { useEffect, useCallback, useState, useRef, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useAutoSave } from "@/hooks/useAutoSave";
import { useKeybindings } from "@/hooks/useKeybindings";
import type { ActionId } from "@/lib/keybindings";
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
  const { t } = useTranslation();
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
        placeholder: t("editor.placeholder"),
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
      ImageWithRelativeSrc.configure({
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
      SnippetExpander,
    ],
    content,
    editorProps: {
      attributes: {
        class:
          "prose prose-lg max-w-none focus:outline-hidden min-h-[calc(100vh-8rem)]",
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

  // Action handler for keybindings
  const handleAction = useCallback(
    (actionId: ActionId) => {
      if (!editor) return;

      switch (actionId) {
        case "file.new":
          useAppStore.getState().newFile();
          break;
        case "file.save": {
          const { currentFile, setUnsaved: storeSetUnsaved, setCurrentFile: storeSetFile, setDocumentTitle: storeSetTitle } = useAppStore.getState();
          if (currentFile && currentFile !== NEW_FILE) {
            const markdown = htmlToMarkdown(editor.getHTML());
            writeFile(currentFile, markdown).then(() => storeSetUnsaved(false));
          } else {
            saveDialog({
              filters: [{ name: t("dialog.markdown"), extensions: ["md"] }],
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
          break;
        }
        case "file.closeTab": {
          const { activeTabId } = useAppStore.getState();
          if (activeTabId) useAppStore.getState().closeTab(activeTabId);
          break;
        }
        case "edit.find":
          setFindShowReplace(false);
          setFindVisible(true);
          break;
        case "edit.findReplace":
          setFindShowReplace(true);
          setFindVisible(true);
          break;
        case "view.commandPalette":
          setCommandPaletteVisible((v) => !v);
          break;
        case "view.shortcuts":
          useAppStore.getState().setShortcutsOpen(true);
          break;
        case "view.toggleSidebar":
          useAppStore.getState().toggleSidebar();
          break;
        case "format.strikethrough":
          editor.chain().focus().toggleStrike().run();
          break;
        case "format.highlight":
          if (!findVisible) editor.chain().focus().toggleHighlight().run();
          break;
        case "edit.duplicateSelection": {
          const { from, to } = editor.state.selection;
          const text = editor.state.doc.textBetween(from, to, "\n");
          if (text) editor.chain().focus().insertContentAt(to, text).run();
          break;
        }
        case "mode.typewriter":
          useAppStore.getState().toggleTypewriterMode();
          break;
        case "mode.focus":
          useAppStore.getState().toggleFocusMode();
          break;
        case "mode.distractionFree":
          useAppStore.getState().toggleDistractionFree();
          break;
        // TipTap handles these natively via StarterKit keymaps:
        // edit.undo, edit.redo, format.bold, format.italic, format.underline,
        // format.code, format.h1, format.h2, format.h3
        default:
          break;
      }
    },
    [editor, findVisible],
  );

  useKeybindings({ editor, onAction: handleAction });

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
