import { Node, mergeAttributes } from "@tiptap/core";

/** Every type the Markdown importer accepts (`> [!type]`), in menu order. */
export const CALLOUT_TYPES = ["note", "info", "tip", "success", "important", "warning", "caution", "error"] as const;

export type CalloutType = (typeof CALLOUT_TYPES)[number];

export interface CalloutOptions {
  HTMLAttributes: Record<string, unknown>;
  types: readonly CalloutType[];
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    callout: {
      setCallout: (attrs?: { type?: CalloutType }) => ReturnType;
      toggleCallout: (attrs?: { type?: CalloutType }) => ReturnType;
      /** Gives the callout around the selection this type, or wraps the selection in one. */
      setCalloutType: (type: CalloutType) => ReturnType;
      unsetCallout: () => ReturnType;
    };
  }
}

export const Callout = Node.create<CalloutOptions>({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,

  addOptions() {
    return {
      HTMLAttributes: {
        class: "lettera-callout",
      },
      types: CALLOUT_TYPES,
    };
  },

  addAttributes() {
    return {
      type: {
        default: "info",
        parseHTML: (element) => element.getAttribute("data-callout-type") || "info",
        renderHTML: (attributes) => ({
          "data-callout-type": attributes.type as string,
        }),
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: "div[data-type='callout']",
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        "data-type": "callout",
      }),
      0,
    ];
  },

  addCommands() {
    return {
      setCallout:
        (attrs) =>
        ({ commands }) => {
          return commands.wrapIn(this.name, attrs);
        },
      // Any callout counts as active, whatever its type: `toggleWrap` with a
      // type would wrap a warning in a new info callout instead of removing it.
      toggleCallout:
        (attrs) =>
        ({ editor, commands }) =>
          editor.isActive(this.name) ? commands.lift(this.name) : commands.wrapIn(this.name, attrs),
      setCalloutType:
        (type) =>
        ({ editor, commands }) =>
          editor.isActive(this.name)
            ? commands.updateAttributes(this.name, { type })
            : commands.wrapIn(this.name, { type }),
      unsetCallout:
        () =>
        ({ commands }) => {
          return commands.lift(this.name);
        },
    };
  },

  addKeyboardShortcuts() {
    return {
      "Mod-Shift-c": () => this.editor.commands.toggleCallout({ type: "info" }),
    };
  },
});
