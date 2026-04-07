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
import { CellSelection, selectedRect } from "@tiptap/pm/tables";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import { common, createLowlight } from "lowlight";
import { MathBlock } from "./extensions/MathBlock";
import { MathInline } from "./extensions/MathInline";
import { MermaidDiagram } from "./extensions/MermaidDiagram";
import { Callout } from "./extensions/Callout";
import { FootnoteRef, FootnoteContent, FootnoteRenumber } from "./extensions/Footnote";
import { ImageDrop } from "./extensions/ImageDrop";
import { SnippetExpander } from "./extensions/SnippetExpander";
import { DialogueFocus, setDialogueFocusEnabled } from "./extensions/DialogueFocus";
import Focus from "@tiptap/extension-focus";
import "katex/dist/katex.min.css";
import { useAppStore } from "@/stores/app-store";
import { useEffect, useCallback, useState, useRef, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useAutoSave } from "@/hooks/useAutoSave";
import { useKeybindings } from "@/hooks/useKeybindings";
import type { ActionId } from "@/lib/keybindings";
import { writeFile, registerTrustedScope } from "@/lib/tauri";
import { htmlToMarkdown } from "@/lib/markdown";
import { NEW_FILE, getFileName, getFolderPath, stripExtension } from "@/lib/path-utils";
import { save as saveDialog } from "@tauri-apps/plugin-dialog";
import { BubbleToolbar } from "./BubbleToolbar";
import { BlockHandle } from "./BlockHandle";
import { TableHandles } from "./TableHandles";
import { FindReplace } from "./FindReplace";
import { CommandPalette } from "./CommandPalette";
import { StatusBar } from "./StatusBar";
import { DistractionFreeControls } from "./DistractionFreeControls";
import { TableSelectionLayer } from "./table/TableSelectionLayer";
import { useTableSelectionController } from "./table/useTableSelectionController";
import { resolveEditorFontCss, LINE_HEIGHT_VALUES, EDITOR_WIDTH_VALUES } from "@/lib/themes";

const lowlight = createLowlight(common);

interface TipTapEditorProps {
  content?: string;
  onUpdate?: (content: string) => void;
  paneIndex?: 0 | 1;
}

export function TipTapEditor({ content = "", onUpdate, paneIndex }: TipTapEditorProps) {
  const { t } = useTranslation();
  const setUnsaved = useAppStore((s) => s.setUnsaved);
  const setEditor = useAppStore((s) => s.setEditor);
  const typewriterMode = useAppStore((s) => s.typewriterMode);
  const typewriterPosition = useAppStore((s) => s.settings.typewriterPosition);
  const typewriterScrollOnClick = useAppStore((s) => s.settings.typewriterScrollOnClick);
  const fontSize = useAppStore((s) => s.settings.fontSize);
  const spellcheck = useAppStore((s) => s.settings.spellcheck);
  const fontFamily = useAppStore((s) => s.settings.fontFamily);
  const lineHeight = useAppStore((s) => s.settings.lineHeight);
  const editorWidth = useAppStore((s) => s.settings.editorWidth);
  const paragraphIndent = useAppStore((s) => s.settings.paragraphIndent);
  const distractionFree = useAppStore((s) => s.distractionFree);
  const dfFontSize = useAppStore((s) => s.settings.distractionFreeFontSize);
  const dfWidth = useAppStore((s) => s.settings.distractionFreeWidth);
  const setDfFontSize = useAppStore((s) => s.setDistractionFreeFontSize);
  const setDfWidth = useAppStore((s) => s.setDistractionFreeWidth);
  const [findVisible, setFindVisible] = useState(false);
  const [findShowReplace, setFindShowReplace] = useState(false);
  const [commandPaletteVisible, setCommandPaletteVisible] = useState(false);
  const [commandPaletteMode, setCommandPaletteMode] = useState<"dialog" | "slash">("dialog");
  const [slashAnchor, setSlashAnchor] = useState<{ top: number; left: number } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const editorStyles = useMemo(() => {
    const activeFontSize = distractionFree ? dfFontSize : fontSize;
    const activeWidth = distractionFree ? `${dfWidth}px` : (EDITOR_WIDTH_VALUES[editorWidth] ?? "65ch");
    return {
      fontFamily: resolveEditorFontCss(fontFamily),
      fontSize: `${activeFontSize}px`,
      lineHeight: LINE_HEIGHT_VALUES[lineHeight] ?? 1.6,
      maxWidth: activeWidth,
    };
  }, [fontFamily, fontSize, lineHeight, editorWidth, distractionFree, dfFontSize, dfWidth]);

  // DF keyboard shortcuts: Cmd+=/- for font, Cmd+Shift+=/- for width
  useEffect(() => {
    if (!distractionFree) return;
    const handler = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey;
      if (!meta) return;

      if (e.shiftKey && (e.key === "=" || e.key === "+")) {
        e.preventDefault();
        const next = Math.min(1200, dfWidth + 40);
        setDfWidth(next);
        import("sonner").then(({ toast }) => toast(`${next}px`, { duration: 1500 }));
      } else if (e.shiftKey && e.key === "-") {
        e.preventDefault();
        const next = Math.max(500, dfWidth - 40);
        setDfWidth(next);
        import("sonner").then(({ toast }) => toast(`${next}px`, { duration: 1500 }));
      } else if (!e.shiftKey && (e.key === "=" || e.key === "+")) {
        e.preventDefault();
        const next = Math.min(36, dfFontSize + 2);
        setDfFontSize(next);
        import("sonner").then(({ toast }) => toast(`${next}px`, { duration: 1500 }));
      } else if (!e.shiftKey && e.key === "-") {
        e.preventDefault();
        const next = Math.max(14, dfFontSize - 2);
        setDfFontSize(next);
        import("sonner").then(({ toast }) => toast(`${next}px`, { duration: 1500 }));
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [distractionFree, dfFontSize, dfWidth, setDfFontSize, setDfWidth]);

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
        // Default 25px is too narrow for new columns under table-layout: fixed (colgroup sets column width).
        cellMinWidth: 80,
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
      MathInline,
      MermaidDiagram,
      Callout,
      FootnoteRef,
      FootnoteContent,
      FootnoteRenumber,
      ImageDrop,
      SnippetExpander,
      DialogueFocus,
      Focus,
    ],
    content,
    autofocus: "start",
    editorProps: {
      handleKeyDown: (view, event) => {
        if (event.key === "Backspace" && (event.metaKey || event.ctrlKey) && editor?.isActive("table")) {
          const chain = editor.chain().focus();
          if (event.altKey && event.shiftKey && editor.can().deleteTable()) {
            chain.deleteTable().run();
            event.preventDefault();
            return true;
          }
          if (event.shiftKey && editor.can().deleteRow()) {
            chain.deleteRow().run();
            event.preventDefault();
            return true;
          }
          if (event.altKey && editor.can().deleteColumn()) {
            chain.deleteColumn().run();
            event.preventDefault();
            return true;
          }
        }

        if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) {
          return false;
        }
        const { selection } = view.state;
        if (!selection.empty) return false;
        const parent = selection.$from.parent;
        const isEmptyParagraph = parent.type.name === "paragraph" && parent.content.size === 0;
        if (!isEmptyParagraph) return false;

        const coords = view.coordsAtPos(selection.$from.pos);
        setCommandPaletteMode("slash");
        setSlashAnchor({ top: coords.bottom + 8, left: coords.left });
        setCommandPaletteVisible(true);
        event.preventDefault();
        return true;
      },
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

  // Sync dialogue focus state with TipTap extension
  const dialogueFocus = useAppStore((s) => s.dialogueFocus);
  useEffect(() => {
    if (editor) setDialogueFocusEnabled(editor, dialogueFocus);
  }, [editor, dialogueFocus]);

  // ── Split View: same-file sync between panes ──────────
  const syncLockRef = useRef(false);

  // Wrap onUpdate to flag sync lock
  useEffect(() => {
    if (!editor || paneIndex === undefined) return;

    const origOnUpdate = () => {
      syncLockRef.current = true;
      // Propagate content to the store for this pane's tab
      const state = useAppStore.getState();
      const pi = paneIndex;
      const pane = state.panes[pi];
      const tab = pane.tabs.find((t) => t.id === pane.activeTabId);
      if (tab) {
        const newHtml = editor.getHTML();
        const newPanes = [...state.panes] as [import("@/stores/app-store").PaneState, import("@/stores/app-store").PaneState];
        newPanes[pi] = {
          ...newPanes[pi],
          tabs: newPanes[pi].tabs.map((t) =>
            t.id === tab.id ? { ...t, content: newHtml } : t
          ),
        };
        useAppStore.setState({ panes: newPanes });
      }
      // Clear the lock after a brief delay
      setTimeout(() => { syncLockRef.current = false; }, 50);
    };

    editor.on("update", origOnUpdate);
    return () => { editor.off("update", origOnUpdate); };
  }, [editor, paneIndex]);

  // Watch other pane for content changes to same file
  useEffect(() => {
    if (!editor || paneIndex === undefined) return;

    const otherPaneIdx = paneIndex === 0 ? 1 : 0;

    const unsub = useAppStore.subscribe(
      (state) => {
        const myPane = state.panes[paneIndex];
        const myTab = myPane.tabs.find((t) => t.id === myPane.activeTabId);
        if (!myTab) return null;

        const otherPane = state.panes[otherPaneIdx];
        const otherTab = otherPane.tabs.find((t) => t.path === myTab.path);
        return otherTab?.content ?? null;
      },
      (otherContent) => {
        if (syncLockRef.current || !otherContent || !editor) return;
        const currentHtml = editor.getHTML();
        if (otherContent !== currentHtml) {
          syncLockRef.current = true;
          editor.commands.setContent(otherContent, { emitUpdate: false });
          setTimeout(() => { syncLockRef.current = false; }, 50);
        }
      },
    );

    return unsub;
  }, [editor, paneIndex]);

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
            }).then(async (path) => {
              if (path) {
                const markdown = htmlToMarkdown(editor.getHTML());
                // Register the chosen directory as trusted before writing
                await registerTrustedScope(getFolderPath(path));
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
          if (activeTabId) useAppStore.getState().safeCloseTab(activeTabId);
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
          setCommandPaletteMode("dialog");
          setSlashAnchor(null);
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
        case "mode.dialogueFocus":
          useAppStore.getState().toggleDialogueFocus();
          break;
        case "view.splitToggle":
          useAppStore.getState().toggleSplit();
          break;
        case "view.splitOrientation":
          useAppStore.getState().toggleSplitOrientation();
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

  // Typewriter mode: scroll cursor to configured vertical position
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
        const targetY = containerRect.height * typewriterPosition;
        const delta = (coords.top - containerRect.top) - targetY;
        container.scrollBy({ top: delta, behavior: "instant" });
      });
    };

    editor.on("selectionUpdate", handleSelectionUpdate);

    // Scroll immediately on mount/activation so the cursor starts at the right position
    handleSelectionUpdate();

    return () => {
      editor.off("selectionUpdate", handleSelectionUpdate);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [editor, typewriterMode, typewriterPosition]);

  // Typewriter mode: scroll on click (optional)
  useEffect(() => {
    if (!editor || !typewriterMode || !typewriterScrollOnClick || !scrollRef.current) return;

    const container = scrollRef.current;

    const handleClick = () => {
      const { view } = editor;
      const { from } = view.state.selection;
      const coords = view.coordsAtPos(from);
      const containerRect = container.getBoundingClientRect();
      const targetY = containerRect.height * typewriterPosition;
      const delta = (coords.top - containerRect.top) - targetY;
      container.scrollBy({ top: delta, behavior: "smooth" });
    };

    container.addEventListener("click", handleClick);
    return () => container.removeEventListener("click", handleClick);
  }, [editor, typewriterMode, typewriterScrollOnClick, typewriterPosition]);

  const handleEditorClick = useCallback(() => {
    editor?.chain().focus().run();
  }, [editor]);

  const tableController = useTableSelectionController(editor);

  useEffect(() => {
    if (!editor) return;
    const dom = editor.view.dom;

    const onCopy = (event: ClipboardEvent) => {
      if (tableController.selection?.type !== "area") return;
      event.preventDefault();
      void tableController.copySelection();
    };

    const onCut = (event: ClipboardEvent) => {
      if (tableController.selection?.type !== "area") return;
      event.preventDefault();
      void tableController.cutSelection();
    };

    const onPaste = (event: ClipboardEvent) => {
      tableController.handlePasteEvent(event);
    };

    dom.addEventListener("copy", onCopy);
    dom.addEventListener("cut", onCut);
    dom.addEventListener("paste", onPaste);
    return () => {
      dom.removeEventListener("copy", onCopy);
      dom.removeEventListener("cut", onCut);
      dom.removeEventListener("paste", onPaste);
    };
  }, [editor, tableController]);

  // #region table backspace/delete hotkeys (AFFiNE parity)
  useEffect(() => {
    if (!editor) return;

    const dom = editor.view.dom;

    const onKeyDown = (event: KeyboardEvent) => {
      // Let the existing mod+backspace/table deletion logic handle shortcuts.
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key !== "Backspace" && event.key !== "Delete") return;
      if (!editor.isActive("table")) return;

      const selection = editor.state.selection;
      if (!(selection instanceof CellSelection)) return;

      const rect = selectedRect(editor.state);
      const rowCount = rect.bottom - rect.top; // bottom is exclusive
      const colCount = rect.right - rect.left; // right is exclusive
      const isFullRowSelection =
        rowCount === 1 && rect.left === 0 && colCount === rect.map.width;

      if (isFullRowSelection) {
        if (!editor.can().deleteRow()) return;
        event.preventDefault();
        event.stopPropagation();
        editor.chain().focus().deleteRow().run();
      } else {
        event.preventDefault();
        event.stopPropagation();
        tableController.clearCurrentArea();
      }
    };

    dom.addEventListener("keydown", onKeyDown);
    return () => {
      dom.removeEventListener("keydown", onKeyDown);
    };
  }, [editor, tableController]);
  // #endregion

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
        mode={commandPaletteMode}
        slashAnchor={slashAnchor}
        onClose={() => {
          setCommandPaletteVisible(false);
          setCommandPaletteMode("dialog");
          setSlashAnchor(null);
        }}
      />
      <BlockHandle editor={editor} />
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
          <TableSelectionLayer rect={tableController.selectionRect} />
          <TableHandles editor={editor} tableController={tableController} />
          <EditorContent editor={editor} />
        </div>
      </div>
      <DistractionFreeControls />
      <StatusBar editor={editor} />
    </div>
  );
}
