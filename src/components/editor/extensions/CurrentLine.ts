import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

export const CurrentLine = Extension.create({
  name: "currentLine",

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("currentLine"),
        props: {
          decorations: (state) => {
            const { selection } = state;
            if (!selection.empty) return DecorationSet.empty;

            const decorations: Decoration[] = [];
            state.doc.nodesBetween(selection.from, selection.to, (node, pos) => {
              if (node.isBlock) {
                decorations.push(
                  Decoration.node(pos, pos + node.nodeSize, {
                    class: "is-active-line",
                  })
                );
              }
            });

            return DecorationSet.create(state.doc, decorations);
          },
        },
      }),
    ];
  },
});
