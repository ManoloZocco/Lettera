import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

/**
 * Marks the top-level block that holds the caret with `has-focus`, which the
 * Focus writing mode keeps lit (globals.css) while the other blocks fade.
 *
 * TipTap's own Focus extension drops the mark whenever the editor loses the
 * keyboard focus, so a menu of the status bar, the sidebar or the settings
 * darkened the whole page. The caret stays where it was, and so does the mark.
 */
export const FocusedBlock = Extension.create({
  name: "focusedBlock",

  addProseMirrorPlugins() {
    const editor = this.editor;
    return [
      new Plugin({
        key: new PluginKey("focused-block"),
        props: {
          decorations: ({ doc, selection }) => {
            if (!editor.isEditable) return DecorationSet.empty;
            const $anchor = selection.$anchor;
            // Inside a block, the block at depth 1; on a selected block (an image, a
            // formula), the node right after the anchor.
            const from = $anchor.depth > 0 ? $anchor.before(1) : $anchor.pos;
            const node = doc.nodeAt(from);
            if (!node) return DecorationSet.empty;
            return DecorationSet.create(doc, [Decoration.node(from, from + node.nodeSize, { class: "has-focus" })]);
          },
        },
      }),
    ];
  },
});
