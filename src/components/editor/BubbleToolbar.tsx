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

  const updatePosition = useCallback(() => {
    const { from, to, empty } = editor.state.selection;
    if (empty) {
      setVisible(false);
      return;
    }

    setVisible(true);

    const gap = 8;

    // Sample multiple positions across the selection to compute a reliable bounding box.
    // This works correctly for both mouse and keyboard selections because it uses
    // ProseMirror's own coordinate system, not the DOM selection API.
    const step = Math.max(1, Math.floor((to - from) / 20)); // sample up to ~20 points
    let minLeft = Infinity;
    let maxRight = -Infinity;
    let maxBottom = -Infinity;

    for (let pos = from; pos <= to; pos += step) {
      const clampedPos = Math.min(pos, to);
      try {
        const coords = editor.view.coordsAtPos(clampedPos);
        if (coords.left < minLeft) minLeft = coords.left;
        if (coords.right > maxRight) maxRight = coords.right;
        if (coords.bottom > maxBottom) maxBottom = coords.bottom;
      } catch {
        // coordsAtPos can throw for invalid positions, skip
      }
    }
    // Always include the exact end position
    try {
      const endCoords = editor.view.coordsAtPos(to);
      if (endCoords.left < minLeft) minLeft = endCoords.left;
      if (endCoords.right > maxRight) maxRight = endCoords.right;
      if (endCoords.bottom > maxBottom) maxBottom = endCoords.bottom;
    } catch { /* ignore */ }

    if (minLeft === Infinity) {
      // Fallback if all coordsAtPos failed
      const start = editor.view.coordsAtPos(from);
      setPosition({ top: start.bottom + gap, left: start.left });
      return;
    }

    setPosition({
      top: maxBottom + gap,
      left: (minLeft + maxRight) / 2,
    });
  }, [editor]);

  useEffect(() => {
    editor.on("selectionUpdate", updatePosition);
    editor.on("blur", () => {
      // Delay to allow toolbar clicks
      setTimeout(() => {
        if (!toolbarRef.current?.contains(document.activeElement)) {
          setVisible(false);
          setShowLinkInput(false);
        }
      }, 150);
    });

    return () => {
      editor.off("selectionUpdate", updatePosition);
    };
  }, [editor, updatePosition]);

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
          className="fixed z-50 flex items-center gap-0.5 rounded-lg border border-border bg-background p-1 shadow-lg"
          style={{
            top: `${position.top}px`,
            left: `${position.left}px`,
            transform: "translateX(-50%)",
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
                      ? "bg-primary/15 text-primary"
                      : "text-muted-foreground hover:bg-foreground/10 hover:text-foreground"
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
