import { Node, mergeAttributes } from "@tiptap/core";
import { Fragment } from "@tiptap/pm/model";
import { isDarkThemeId } from "@/lib/themes";

export interface MermaidDiagramOptions {
  HTMLAttributes: Record<string, unknown>;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    mermaidDiagram: {
      setMermaidDiagram: () => ReturnType;
    };
  }
}

// Lazy singleton: only import mermaid once, reuse the promise
let mermaidReady: Promise<typeof import("mermaid")["default"]> | null = null;

/** Detect if the current app theme is dark-ish */
function isDarkTheme(): boolean {
  const theme = document.documentElement.getAttribute("data-theme") ?? "";
  // Match actual dark theme modes set by useTheme.ts
  if (isDarkThemeId(theme)) return true;
  // Fallback: check computed background luminance
  const bg = getComputedStyle(document.documentElement).getPropertyValue("--background").trim();
  if (bg) {
    // HSL backgrounds with lightness < 50% are dark
    const match = bg.match(/(\d+(?:\.\d+)?)\s*%\s*$/);
    if (match && match[1] && parseFloat(match[1]) < 50) return true;
  }
  return false;
}

async function getMermaid(dark = isDarkTheme()) {
  if (!mermaidReady) {
    mermaidReady = import("mermaid").then((m) => m.default);
  }
  const mermaid = await mermaidReady;
  mermaid.initialize({
    startOnLoad: false,
    theme: dark ? "dark" : "default",
    securityLevel: "strict",
    fontFamily: '"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    flowchart: {
      padding: 24,
      nodeSpacing: 40,
      rankSpacing: 50,
      useMaxWidth: false,
      htmlLabels: true,
    },
    sequence: {
      useMaxWidth: false,
      boxMargin: 8,
      noteMargin: 10,
    },
    pie: {
      useMaxWidth: false,
    },
  });
  return mermaid;
}

let printRenderCounter = 0;

/**
 * Draws a diagram in the light theme, whatever the app's theme: for paper.
 * Rejects when the source is not a valid diagram.
 */
export async function renderMermaidForPrint(source: string): Promise<string> {
  const mermaid = await getMermaid(false);
  const { svg } = await mermaid.render(`mermaid-print-${++printRenderCounter}`, source);
  return svg;
}

let renderCounter = 0;

export const MermaidDiagram = Node.create<MermaidDiagramOptions>({
  name: "mermaidDiagram",
  group: "block",
  content: "text*",
  marks: "",
  code: true,
  defining: true,

  addOptions() {
    return {
      HTMLAttributes: {
        class: "lettera-mermaid-diagram",
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: "div[data-type='mermaid-diagram']",
        preserveWhitespace: "full" as const,
        // Use getContent to manually extract text from <pre><code>,
        // bypassing ProseMirror's DOMParser whitespace normalization
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        getContent: (domNode: any, schema: any) => {
          const el = domNode as HTMLElement;
          const code = el.querySelector("code");
          const raw = (code ?? el).textContent ?? "";
          // Create a Fragment with a text node directly, preserving newlines
          if (!raw.trim()) {
            const emptyNode = schema.nodes["mermaidDiagram"].createAndFill();
            return emptyNode?.content ?? schema.nodes.doc.create().content;
          }
          return Fragment.from(schema.text(raw));
        },
      },
      // Type assertion needed: TipTap types reference PM Node but getContent receives DOM Node
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ] as any;
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        "data-type": "mermaid-diagram",
      }),
      ["pre", ["code", 0]],
    ];
  },

  addCommands() {
    return {
      setMermaidDiagram:
        () =>
        ({ commands }) => {
          return commands.setNode(this.name);
        },
    };
  },

  addNodeView() {
    return ({ node, editor, getPos }) => {
      const container = document.createElement("div");
      container.classList.add("lettera-mermaid-diagram");
      container.setAttribute("data-type", "mermaid-diagram");

      const preview = document.createElement("div");
      preview.classList.add("lettera-mermaid-preview");

      const input = document.createElement("pre");
      input.classList.add("lettera-mermaid-input");
      input.setAttribute("contenteditable", "true");
      input.setAttribute("spellcheck", "false");

      // Check if split view is enabled
      const getSplitView = (): boolean => {
        try {
          // Synchronous require() avoids a circular import at module-load time between
          // this extension and the Zustand store which ultimately imports editor code.
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          const { useAppStore } = require("@/stores/app-store");
          return useAppStore.getState().settings.mermaidSplitView ?? false;
        } catch {
          return false;
        }
      };

      let debounceTimer: ReturnType<typeof setTimeout> | null = null;

      const renderDiagram = async (source: string) => {
        if (!source.trim()) {
          preview.innerHTML =
            '<span class="lettera-mermaid-placeholder">Enter Mermaid diagram...</span>';
          preview.classList.add("is-empty");
          return;
        }
        try {
          const mermaid = await getMermaid();
          const id = `mermaid-render-${++renderCounter}`;
          const { svg } = await mermaid.render(id, source);
          preview.innerHTML = svg;
          preview.classList.remove("is-empty");
          container.classList.remove("has-error");
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          preview.innerHTML = `<span class="lettera-mermaid-error">${msg}</span>`;
          preview.classList.remove("is-empty");
          container.classList.add("has-error");
        }
      };

      const source = node.textContent;
      renderDiagram(source);
      input.textContent = source;

      let isEditing = false;
      const isSplit = getSplitView();

      if (isSplit) {
        container.classList.add("is-split");
      }

      const showEdit = () => {
        if (isEditing) return;
        isEditing = true;
        container.classList.add("is-editing");
        if (!isSplit) {
          // In default mode, hide preview and show input
          preview.style.display = "none";
        }
        input.style.display = "block";
        input.focus();
      };

      const showPreview = () => {
        if (!isEditing) return;
        isEditing = false;
        container.classList.remove("is-editing");
        if (!isSplit) {
          // In default mode, show preview and hide input
          input.style.display = "none";
          preview.style.display = "block";
        }
        renderDiagram(input.textContent || "");
      };

      if (!isSplit) {
        // Default mode: click preview to edit
        preview.addEventListener("click", () => {
          if (!editor.isEditable) return;
          showEdit();
        });
        input.addEventListener("blur", showPreview);
      }

      // Sync edits back to ProseMirror document
      input.addEventListener("input", () => {
        if (typeof getPos === "function") {
          const pos = getPos();
          if (pos == null) return;
          const text = input.textContent || "";
          const { tr } = editor.view.state;
          tr.replaceWith(
            pos + 1,
            pos + node.nodeSize - 1,
            text ? editor.view.state.schema.text(text) : [],
          );
          editor.view.dispatch(tr);
        }

        // In split mode, debounce re-render as user types
        if (isSplit) {
          if (debounceTimer) clearTimeout(debounceTimer);
          debounceTimer = setTimeout(() => {
            renderDiagram(input.textContent || "");
          }, 400);
        }
      });

      input.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          showPreview();
          editor.commands.focus();
        }
        // In default mode, Enter commits; in split mode, Enter is a newline
        if (e.key === "Enter" && !e.shiftKey && !isSplit) {
          e.preventDefault();
          showPreview();
          editor.commands.focus();
        }
      });

      // Start in preview mode (unless split)
      if (isSplit) {
        input.style.display = "block";
        preview.style.display = "block";
      } else {
        input.style.display = "none";
        preview.style.display = "block";
      }

      container.appendChild(preview);
      container.appendChild(input);

      return {
        dom: container,
        contentDOM: undefined,
        update: (updatedNode) => {
          if (updatedNode.type.name !== this.name) return false;
          const newSource = updatedNode.textContent;
          if (!isEditing) {
            renderDiagram(newSource);
          }
          return true;
        },
        destroy: () => {
          if (debounceTimer) clearTimeout(debounceTimer);
        },
      };
    };
  },

  addInputRules() {
    return [];
  },
});
