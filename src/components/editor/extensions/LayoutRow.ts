import { Node, mergeAttributes } from "@tiptap/core";

export interface LayoutRowOptions {
  HTMLAttributes: Record<string, unknown>;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    layoutRow: {
      insertLayout: (cols?: number) => ReturnType;
    };
  }
}

export const LayoutRow = Node.create<LayoutRowOptions>({
  name: "layoutRow",
  group: "block",
  content: "layoutColumn+",
  defining: true,

  addOptions() {
    return {
      HTMLAttributes: {
        class: "lettera-layout-row",
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: "div[data-type='layout-row']",
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        "data-type": "layout-row",
      }),
      0,
    ];
  },

  addCommands() {
    return {
      insertLayout:
        (cols = 2) =>
        ({ tr, dispatch, state }) => {
          const { schema } = state;
          if (!schema.nodes.layoutRow || !schema.nodes.layoutColumn || !schema.nodes.paragraph) {
            return false;
          }
          const columns = [];
          for (let i = 0; i < cols; i++) {
            columns.push(
              schema.nodes.layoutColumn.create(
                { width: `${Math.round(100 / cols)}%` },
                [schema.nodes.paragraph.create()]
              )
            );
          }
          const row = schema.nodes.layoutRow.create(null, columns);
          if (dispatch) {
            tr.replaceSelectionWith(row);
          }
          return true;
        },
    };
  },
});
