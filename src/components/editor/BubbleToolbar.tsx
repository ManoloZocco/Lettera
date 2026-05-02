import type { Editor } from "@tiptap/react";
import { useEffect, useRef, useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Code,
  Highlighter,
  Link,
  Superscript,
  Subscript,
  List,
  ListOrdered,
  Heading1,
  Heading2,
  Heading3,
  Quote,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { AnimatePresence, motion } from "framer-motion";

interface BubbleToolbarProps {
  editor: Editor;
}

export function BubbleToolbar({ editor }: BubbleToolbarProps) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const toolbarRef = useRef<HTMLDivElement>(null);
  // Tracks whether the current selection was initiated by mouse or keyboard
  const selectionSource = useRef<"mouse" | "keyboard" | "none">("none");

  const getEditorDom = useCallback(() => {
    if (editor.isDestroyed) return null;

    try {
      return editor.view.dom;
    } catch {
      return null;
    }
  }, [editor]);

  // Position for mouse selections: use DOM range bounding rect (accurate for mouse)
  const updatePositionMouse = useCallback(() => {
    const { empty } = editor.state.selection;
    if (empty) { setVisible(false); return; }

    const domSelection = window.getSelection();
    if (!domSelection || domSelection.rangeCount === 0) { setVisible(false); return; }

    const rect = domSelection.getRangeAt(0).getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) { setVisible(false); return; }

    setVisible(true);
    setPosition({ top: rect.bottom + 8, left: rect.left + rect.width / 2 });
  }, [editor]);

  // Position for keyboard selections: use coordsAtPos on actual characters (not block rect)
  const updatePositionKeyboard = useCallback(() => {
    const { from, to, empty } = editor.state.selection;
    if (empty) { setVisible(false); return; }

    try {
      // coordsAtPos(from) → viewport coords of first selected char
      // coordsAtPos(to, -1) → viewport coords of last selected char (bias -1 = look left of cursor)
      const startCoords = editor.view.coordsAtPos(from);
      const endCoords = editor.view.coordsAtPos(to, -1);
      const centerX = (startCoords.left + endCoords.right) / 2;
      const bottom = Math.max(startCoords.bottom, endCoords.bottom);
      setVisible(true);
      setPosition({ top: bottom + 8, left: centerX });
    } catch {
      setVisible(false);
    }
  }, [editor]);

  useEffect(() => {
    let dom: HTMLElement | null = null;

    // --- Mouse tracking ---
    const onMouseDown = () => { selectionSource.current = "mouse"; };
    const onMouseUp = () => {
      if (selectionSource.current === "mouse") {
        setTimeout(updatePositionMouse, 10);
      }
    };

    // --- Keyboard tracking ---
    // Keys that extend a selection (Shift+anything directional, Cmd+A)
    const isSelectionKey = (e: KeyboardEvent) =>
      (e.shiftKey && (
        e.key === "ArrowLeft" || e.key === "ArrowRight" ||
        e.key === "ArrowUp" || e.key === "ArrowDown" ||
        e.key === "Home" || e.key === "End" ||
        e.key === "PageUp" || e.key === "PageDown"
      )) ||
      ((e.metaKey || e.ctrlKey) && e.key === "a");

    const onKeyDown = (e: KeyboardEvent) => {
      if (isSelectionKey(e)) {
        selectionSource.current = "keyboard";
      } else if (!e.shiftKey) {
        // Any non-shift key resets source; selection will be empty → toolbar hides via selectionUpdate
        selectionSource.current = "none";
      }
    };

    // Fallback: Cmd+A may be caught at document level before reaching the editor DOM
    const onDocKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "a") {
        // Only act if the editor has focus
        if (dom && (dom.contains(document.activeElement) || document.activeElement === dom)) {
          selectionSource.current = "keyboard";
        }
      }
    };

    const detachDomListeners = () => {
      if (!dom) return;
      dom.removeEventListener("mousedown", onMouseDown);
      dom.removeEventListener("mouseup", onMouseUp);
      dom.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("keydown", onDocKeyDown);
      dom = null;
    };

    const attachDomListeners = () => {
      const nextDom = getEditorDom();
      if (!nextDom || nextDom === dom) return;

      detachDomListeners();
      dom = nextDom;
      dom.addEventListener("mousedown", onMouseDown);
      dom.addEventListener("mouseup", onMouseUp);
      dom.addEventListener("keydown", onKeyDown);
      document.addEventListener("keydown", onDocKeyDown);
    };

    const onSelectionUpdate = () => {
      if (selectionSource.current === "mouse") updatePositionMouse();
      else if (selectionSource.current === "keyboard") updatePositionKeyboard();
      else {
        // Source unknown (e.g. Cmd+A intercepted before keydown fires) —
        // if there's a non-empty selection, treat it as keyboard.
        const { empty } = editor.state.selection;
        if (empty) setVisible(false);
        else updatePositionKeyboard();
      }
    };

    const onBlur = () => {
      setTimeout(() => {
        if (!toolbarRef.current?.contains(document.activeElement)) {
          setVisible(false);
          setShowLinkInput(false);
          selectionSource.current = "none";
        }
      }, 150);
    };

    const onEditorUnmount = () => {
      detachDomListeners();
      setVisible(false);
      setShowLinkInput(false);
      selectionSource.current = "none";
    };

    attachDomListeners();
    editor.on("mount", attachDomListeners);
    editor.on("unmount", onEditorUnmount);
    editor.on("selectionUpdate", onSelectionUpdate);
    editor.on("blur", onBlur);

    return () => {
      detachDomListeners();
      editor.off("mount", attachDomListeners);
      editor.off("unmount", onEditorUnmount);
      editor.off("selectionUpdate", onSelectionUpdate);
      editor.off("blur", onBlur);
    };
  }, [editor, getEditorDom, updatePositionMouse, updatePositionKeyboard]);

  const handleSetLink = () => {
    if (linkUrl.trim()) {
      editor
        .chain()
        .focus()
        .extendMarkRange("link")
        .setLink({ href: linkUrl.trim() })
        .run();
    } else {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
    }
    setShowLinkInput(false);
    setLinkUrl("");
  };

  const buttons = [
    {
      icon: Bold,
      action: () => editor.chain().focus().toggleBold().run(),
      isActive: editor.isActive("bold"),
      title: t("toolbar.bold"),
    },
    {
      icon: Italic,
      action: () => editor.chain().focus().toggleItalic().run(),
      isActive: editor.isActive("italic"),
      title: t("toolbar.italic"),
    },
    {
      icon: Underline,
      action: () => editor.chain().focus().toggleUnderline().run(),
      isActive: editor.isActive("underline"),
      title: t("toolbar.underline"),
    },
    {
      icon: Strikethrough,
      action: () => editor.chain().focus().toggleStrike().run(),
      isActive: editor.isActive("strike"),
      title: t("toolbar.strikethrough"),
    },
    {
      icon: Code,
      action: () => editor.chain().focus().toggleCode().run(),
      isActive: editor.isActive("code"),
      title: t("toolbar.code"),
    },
    {
      icon: Highlighter,
      action: () => editor.chain().focus().toggleHighlight().run(),
      isActive: editor.isActive("highlight"),
      title: t("toolbar.highlight"),
    },
    { type: "separator" as const },
    {
      icon: Heading1,
      action: () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
      isActive: editor.isActive("heading", { level: 1 }),
      title: t("toolbar.h1"),
    },
    {
      icon: Heading2,
      action: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
      isActive: editor.isActive("heading", { level: 2 }),
      title: t("toolbar.h2"),
    },
    {
      icon: Heading3,
      action: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
      isActive: editor.isActive("heading", { level: 3 }),
      title: t("toolbar.h3"),
    },
    { type: "separator" as const },
    {
      icon: List,
      action: () => editor.chain().focus().toggleBulletList().run(),
      isActive: editor.isActive("bulletList"),
      title: t("toolbar.bulletList"),
    },
    {
      icon: ListOrdered,
      action: () => editor.chain().focus().toggleOrderedList().run(),
      isActive: editor.isActive("orderedList"),
      title: t("toolbar.orderedList"),
    },
    {
      icon: Quote,
      action: () => editor.chain().focus().toggleBlockquote().run(),
      isActive: editor.isActive("blockquote"),
      title: t("toolbar.blockquote"),
    },
    { type: "separator" as const },
    {
      icon: AlignLeft,
      action: () => editor.chain().focus().setTextAlign("left").run(),
      isActive: editor.isActive({ textAlign: "left" }),
      title: t("toolbar.alignLeft", "Align left"),
    },
    {
      icon: AlignCenter,
      action: () => editor.chain().focus().setTextAlign("center").run(),
      isActive: editor.isActive({ textAlign: "center" }),
      title: t("toolbar.alignCenter", "Align center"),
    },
    {
      icon: AlignRight,
      action: () => editor.chain().focus().setTextAlign("right").run(),
      isActive: editor.isActive({ textAlign: "right" }),
      title: t("toolbar.alignRight", "Align right"),
    },
    {
      icon: AlignJustify,
      action: () => editor.chain().focus().setTextAlign("justify").run(),
      isActive: editor.isActive({ textAlign: "justify" }),
      title: t("toolbar.alignJustify", "Justify"),
    },
    { type: "separator" as const },
    {
      icon: Superscript,
      action: () => editor.chain().focus().toggleSuperscript().run(),
      isActive: editor.isActive("superscript"),
      title: t("toolbar.superscript"),
    },
    {
      icon: Subscript,
      action: () => editor.chain().focus().toggleSubscript().run(),
      isActive: editor.isActive("subscript"),
      title: t("toolbar.subscript"),
    },
    {
      icon: Link,
      action: () => {
        const previousUrl = editor.getAttributes("link").href ?? "";
        setLinkUrl(previousUrl);
        setShowLinkInput(true);
      },
      isActive: editor.isActive("link"),
      title: t("toolbar.link"),
    },
  ];

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          ref={toolbarRef}
          initial={{ opacity: 0, y: 4, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 4, scale: 0.95 }}
          transition={{ duration: 0.12 }}
          className="fixed z-50 flex items-center gap-0.5 rounded-lg border border-border p-1"
          style={{
            top: `${position.top}px`,
            left: `${position.left}px`,
            transform: "translateX(-50%)",
            backgroundColor: "color-mix(in srgb, var(--background) 95%, transparent)",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
            boxShadow: "var(--shadow-deep)",
          }}
        >
          {showLinkInput ? (
            <div className="flex items-center gap-1 px-1">
              <input
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSetLink();
                  if (e.key === "Escape") {
                    setShowLinkInput(false);
                    setLinkUrl("");
                  }
                }}
                placeholder="https://..."
                className="h-6 w-48 px-2 text-xs rounded border border-border bg-secondary text-foreground outline-hidden focus:border-primary"
                autoFocus
              />
              <button
                onClick={handleSetLink}
                className="h-6 px-2 text-xs rounded bg-primary text-primary-foreground hover:opacity-90"
              >
                {t("common.set")}
              </button>
            </div>
          ) : (
            buttons.map((btn, i) => {
              if ("type" in btn && btn.type === "separator") {
                return (
                  <div
                    key={`sep-${i}`}
                    className="w-px h-5 bg-border mx-0.5"
                  />
                );
              }
              const b = btn as {
                icon: React.ElementType;
                action: () => void;
                isActive: boolean;
                title: string;
              };
              return (
                <button
                  key={b.title}
                  onMouseDown={(e) => {
                    e.preventDefault(); // Prevent stealing focus from editor
                    b.action();
                  }}
                  title={b.title}
                  className={cn(
                    "p-1.5 rounded-md transition-colors",
                    b.isActive
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
                  )}
                >
                  <b.icon size={14} />
                </button>
              );
            })
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
