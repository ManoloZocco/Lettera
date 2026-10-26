import type { Editor, NodeViewRendererProps } from "@tiptap/core";

/*
 * The source field of a formula or a diagram: an editable element of its own
 * inside a node view, whose text is the node's content.
 */

/**
 * `stopEvent` of a node view with a source field: the keys typed in the field
 * belong to it. Handled by the editor, Backspace at the start of the field
 * merged the node into the block above.
 */
export function keepsOwnEvents(field: HTMLElement, event: Event): boolean {
  return field.contains(event.target as Node);
}

/**
 * Writes `text` as the whole content of the node at `getPos()`: the source
 * field of a formula or a diagram, typed into its own editable element.
 *
 * The node is read from the current document, not taken from the node view's
 * creation: its size changes with every keystroke, and replacing the range of
 * the original node left part of the old text in place, duplicating it.
 */
export function replaceNodeText(
  editor: Editor,
  getPos: NodeViewRendererProps["getPos"],
  text: string,
): void {
  if (typeof getPos !== "function") return;
  const pos = getPos();
  if (pos == null) return;
  const { state } = editor.view;
  const node = state.doc.nodeAt(pos);
  if (!node) return;
  editor.view.dispatch(
    state.tr.replaceWith(pos + 1, pos + node.nodeSize - 1, text ? state.schema.text(text) : []),
  );
}
