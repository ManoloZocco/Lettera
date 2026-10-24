import { Node, mergeAttributes, nodePasteRule } from "@tiptap/core";
import { isDisplayEquation } from "@/lib/bare-latex";
import { bareLatexPasteRule } from "./bare-latex-paste-rule";

let katexInstance: typeof import("katex")["default"] | null = null;
async function getKatex() {
  if (!katexInstance) {
    katexInstance = await import("katex").then((m) => m.default);
  }
  return katexInstance!;
}

export interface MathInlineOptions {
  HTMLAttributes: Record<string, unknown>;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    mathInline: {
      setMathInline: () => ReturnType;
    };
  }
}

export const MathInline = Node.create<MathInlineOptions>({
  name: "mathInline",
  group: "inline",
  inline: true,
  atom: true,
  content: "text*",
  marks: "",
  code: true,

  addOptions() {
    return {
      HTMLAttributes: {
        class: "lettera-math-inline",
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: "span[data-type='math-inline']",
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        "data-type": "math-inline",
      }),
      0,
    ];
  },

  addCommands() {
    return {
      setMathInline:
        () =>
        ({ commands }) => {
          return commands.setNode(this.name);
        },
    };
  },

  addNodeView() {
    return ({ node, editor, getPos }) => {
      const container = document.createElement("span");
      container.classList.add("lettera-math-inline");
      container.setAttribute("data-type", "math-inline");

      const preview = document.createElement("span");
      preview.classList.add("lettera-math-inline-preview");

      const input = document.createElement("span");
      input.classList.add("lettera-math-inline-input");
      input.setAttribute("contenteditable", "true");
      input.setAttribute("spellcheck", "false");

      const renderMath = async (latex: string) => {
        if (!latex.trim()) {
          preview.innerHTML =
            '<span class="lettera-math-placeholder">$…$</span>';
          preview.classList.add("is-empty");
          return;
        }
        try {
          const katex = await getKatex();
          preview.innerHTML = katex.renderToString(latex, {
            displayMode: false,
            throwOnError: false,
            strict: false,
          });
          preview.classList.remove("is-empty");
        } catch {
          preview.innerHTML = `<span class="lettera-math-error">${latex}</span>`;
          preview.classList.remove("is-empty");
        }
      };

      const latex = node.textContent;
      renderMath(latex);
      input.textContent = latex;

      // Toggle between preview and edit modes
      let isEditing = false;

      const showEdit = () => {
        if (isEditing) return;
        isEditing = true;
        container.classList.add("is-editing");
        input.style.display = "inline";
        preview.style.display = "none";
        // Place cursor at end
        requestAnimationFrame(() => {
          input.focus();
          const range = document.createRange();
          const sel = window.getSelection();
          range.selectNodeContents(input);
          range.collapse(false);
          sel?.removeAllRanges();
          sel?.addRange(range);
        });
      };

      const showPreview = () => {
        if (!isEditing) return;
        isEditing = false;
        container.classList.remove("is-editing");
        input.style.display = "none";
        preview.style.display = "inline";
        renderMath(input.textContent || "");
      };

      preview.addEventListener("click", (e) => {
        if (!editor.isEditable) return;
        e.stopPropagation();
        showEdit();
      });

      input.addEventListener("blur", showPreview);

      input.addEventListener("input", () => {
        if (typeof getPos === "function") {
          const pos = getPos();
          if (pos == null) return;
          const text = input.textContent || "";
          const { tr } = editor.view.state;
          tr.replaceWith(
            pos + 1,
            pos + node.nodeSize - 1,
            text ? editor.view.state.schema.text(text) : []
          );
          editor.view.dispatch(tr);
        }
      });

      input.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          showPreview();
          editor.commands.focus();
        }
        if (e.key === "Enter") {
          e.preventDefault();
          showPreview();
          editor.commands.focus();
        }
      });

      // Start in preview mode
      input.style.display = "none";

      container.appendChild(preview);
      container.appendChild(input);

      return {
        dom: container,
        contentDOM: undefined,
        stopEvent: (event: Event) => {
          // Allow input events inside the editable span
          if (isEditing && container.contains(event.target as HTMLElement)) {
            return true;
          }
          return false;
        },
        update: (updatedNode) => {
          if (updatedNode.type.name !== this.name) return false;
          const newLatex = updatedNode.textContent;
          if (!isEditing) {
            renderMath(newLatex);
          }
          return true;
        },
        destroy: () => {
          // Cleanup
        },
      };
    };
  },

  addInputRules() {
    return [];
  },

  addPasteRules() {
    return [
      nodePasteRule({
        // The same rule as opening a file (markdown.ts, mathInline): as in
        // Pandoc, the opening $ is followed by a non-space and the closing
        // one preceded by a non-space and not followed by a digit, so a price
        // like "5$ oggi e 10$ domani" stays text.
        find: /(?<![\\$])\$(?=[^\s$])([^$\n]*?[^\s\\])\$(?![\d$])/g,
        type: this.type,
        getAttributes: (match) => ({ latex: match[1] }),
        getContent: (attrs) =>
          attrs?.latex ? [{ type: "text", text: attrs.latex as string }] : [],
      }),
      // Bare LaTeX with no $ delimiters at all — happens when pasting text
      // copied via "copy all" from tools that strip the original $...$
      // wrapping but leave the raw TeX commands (\times, subscripts, ...).
      // Full equations (containing "=") are excluded here — MathBlock's own
      // paste rule promotes those to a centered display line instead.
      bareLatexPasteRule(this.type, (latex) => !isDisplayEquation(latex)),
    ];
  },
});
