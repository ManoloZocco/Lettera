import { Node, mergeAttributes } from "@tiptap/core";

export interface LayoutColumnOptions {
  HTMLAttributes: Record<string, unknown>;
}

export const LayoutColumn = Node.create<LayoutColumnOptions>({
  name: "layoutColumn",
  group: "block",
  content: "block+",
  defining: true,

  addOptions() {
    return {
      HTMLAttributes: {
        class: "lettera-layout-column",
      },
    };
  },

  addAttributes() {
    return {
      width: {
        default: "50%",
        parseHTML: (element) => element.getAttribute("data-width") || "50%",
        renderHTML: (attributes) => {
          if (!attributes.width) {
            return {};
          }
          return {
            "data-width": attributes.width,
            style: `width: ${attributes.width};`,
          };
        },
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: "div[data-type='layout-column']",
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        "data-type": "layout-column",
      }),
      0,
    ];
  },
});
