import type { Editor } from "@tiptap/react";
import { useEffect, useRef, useState, useCallback } from "react";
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

    // Get selection coordinates
    const start = editor.view.coordsAtPos(from);
    const end = editor.view.coordsAtPos(to);

    const editorElement = editor.view.dom.closest(".overflow-y-auto");
    if (!editorElement) return;

    const editorRect = editorElement.getBoundingClientRect();
    const centerX = (start.left + end.left) / 2 - editorRect.left;
    const topY = start.top - editorRect.top - 10;

    setPosition({
      top: topY + editorElement.scrollTop,
      left: centerX,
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
      title: "Bold",
    },
    {
      icon: Italic,
      action: () => editor.chain().focus().toggleItalic().run(),
      isActive: editor.isActive("italic"),
      title: "Italic",
    },
    {
      icon: Underline,
      action: () => editor.chain().focus().toggleUnderline().run(),
      isActive: editor.isActive("underline"),
      title: "Underline",
    },
    {
      icon: Strikethrough,
      action: () => editor.chain().focus().toggleStrike().run(),
      isActive: editor.isActive("strike"),
      title: "Strikethrough",
    },
    {
      icon: Code,
      action: () => editor.chain().focus().toggleCode().run(),
      isActive: editor.isActive("code"),
      title: "Code",
    },
    {
      icon: Highlighter,
      action: () => editor.chain().focus().toggleHighlight().run(),
      isActive: editor.isActive("highlight"),
      title: "Highlight",
    },
    { type: "separator" as const },
    {
      icon: Heading1,
      action: () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
      isActive: editor.isActive("heading", { level: 1 }),
      title: "Heading 1",
    },
    {
      icon: Heading2,
      action: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
      isActive: editor.isActive("heading", { level: 2 }),
      title: "Heading 2",
    },
    {
      icon: Heading3,
      action: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
      isActive: editor.isActive("heading", { level: 3 }),
      title: "Heading 3",
    },
    { type: "separator" as const },
    {
      icon: List,
      action: () => editor.chain().focus().toggleBulletList().run(),
      isActive: editor.isActive("bulletList"),
      title: "Bullet List",
    },
    {
      icon: ListOrdered,
      action: () => editor.chain().focus().toggleOrderedList().run(),
      isActive: editor.isActive("orderedList"),
      title: "Ordered List",
    },
    {
      icon: Quote,
      action: () => editor.chain().focus().toggleBlockquote().run(),
      isActive: editor.isActive("blockquote"),
      title: "Blockquote",
    },
    { type: "separator" as const },
    {
      icon: Superscript,
      action: () => editor.chain().focus().toggleSuperscript().run(),
      isActive: editor.isActive("superscript"),
      title: "Superscript",
    },
    {
      icon: Subscript,
      action: () => editor.chain().focus().toggleSubscript().run(),
      isActive: editor.isActive("subscript"),
      title: "Subscript",
    },
    {
      icon: Link,
      action: () => {
        const previousUrl = editor.getAttributes("link").href ?? "";
        setLinkUrl(previousUrl);
        setShowLinkInput(true);
      },
      isActive: editor.isActive("link"),
      title: "Link",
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
          className="absolute z-50 flex items-center gap-0.5 rounded-lg border border-border bg-background p-1 shadow-lg"
          style={{
            top: `${position.top}px`,
            left: `${position.left}px`,
            transform: "translate(-50%, -100%)",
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
                className="h-6 w-48 px-2 text-xs rounded border border-border bg-background-secondary text-foreground outline-none focus:border-accent"
                autoFocus
              />
              <button
                onClick={handleSetLink}
                className="h-6 px-2 text-xs rounded bg-accent text-accent-foreground hover:opacity-90"
              >
                Set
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
                      ? "bg-accent/15 text-accent"
                      : "text-foreground-secondary hover:bg-foreground/10 hover:text-foreground"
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
