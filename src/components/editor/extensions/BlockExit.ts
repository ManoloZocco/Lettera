import { Extension, findParentNode, isNodeEmpty } from "@tiptap/core";
import type { EditorState, Transaction } from "@tiptap/pm/state";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

export const DEFAULT_EXIT_HINTS = { callout: "", blockquote: "" };

export interface BlockExitOptions {
  /**
   * The blocks the keyboard can leave, each with the hint shown on its empty
   * last line. A block with "" can still be left, without a hint.
   */
  hints: Record<string, string>;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    blockExit: {
      /** Moves the cursor to a paragraph right below the innermost callout or quote around it. */
      exitBlock: () => ReturnType;
    };
  }
}

/**
 * Leaving a callout or a quote with the keyboard.
 *
 * - Enter on the empty last line drops that line and continues below the
 *   block. The core keymap alone would lift the line out, leaving the
 *   paragraph already below the block as a second empty line.
 * - Mod-Enter leaves the block from any line, taking the place of the hard
 *   break it gives elsewhere; a link under the cursor still opens first
 *   (BubbleToolbar, capture phase).
 *
 * Priority 101: at the default 100, the core keymap (Enter) and HardBreak
 * (Mod-Enter) answer first.
 */
export const BlockExit = Extension.create<BlockExitOptions>({
  name: "blockExit",
  priority: 101,

  addOptions() {
    return { hints: DEFAULT_EXIT_HINTS };
  },

  addCommands() {
    return {
      exitBlock:
        () =>
        ({ state, tr, dispatch }) => {
          const block = exitableBlock(state, this.options.hints);
          return block !== undefined && exitBelow(tr, block.pos, dispatch);
        },
    };
  },

  addKeyboardShortcuts() {
    // Both keys check before running a command: TipTap dispatches a
    // command's transaction even when it returns false. The checks only look
    // at the cursor's ancestors (`isActive` would walk the document).
    return {
      "Mod-Enter": () =>
        exitableBlock(this.editor.state, this.options.hints) !== undefined && this.editor.commands.exitBlock(),
      Enter: () => {
        const line = emptyLastLine(this.editor.state, this.options.hints);
        return (
          line !== null &&
          this.editor.commands.command(({ tr, dispatch }) => exitBelow(tr, line.blockPos, dispatch, line))
        );
      },
    };
  },

  addProseMirrorPlugins() {
    const { hints } = this.options;
    return [
      new Plugin({
        key: new PluginKey("blockExitHint"),
        props: {
          decorations: (state) => {
            if (!this.editor.isEditable) return null;
            const line = emptyLastLine(state, hints);
            if (!line?.hint) return null;
            return DecorationSet.create(state.doc, [
              Decoration.node(line.from, line.to, { class: "lettera-block-exit-hint", "data-placeholder": line.hint }),
            ]);
          },
        },
      }),
    ];
  },
});

/** The innermost block around the cursor that the keyboard can leave. */
function exitableBlock(state: EditorState, hints: Record<string, string>) {
  return findParentNode((node) => node.type.name in hints)(state.selection);
}

/**
 * The empty paragraph holding a collapsed cursor, when it is the last line of
 * a block in `hints` that has something above it. A block with only that
 * line is left to ProseMirror, whose Enter unwraps it. O(1): only the
 * cursor's own ancestors are looked at.
 */
function emptyLastLine(state: EditorState, hints: Record<string, string>) {
  const { $from, empty } = state.selection;
  if (!empty || $from.depth < 2) return null;
  const line = $from.parent;
  const block = $from.node(-1);
  if (line.type.name !== "paragraph" || !isNodeEmpty(line)) return null;
  const hint = hints[block.type.name];
  if (hint === undefined || block.childCount < 2) return null;
  if ($from.index(-1) !== block.childCount - 1) return null;
  return { from: $from.before(), to: $from.after(), blockPos: $from.before(-1), hint };
}

/**
 * Puts the cursor in an empty paragraph right after the block at
 * `blockPos`: the one already there (often the trailing paragraph the
 * editor keeps at the end), or a new one. `drop`, a range inside the
 * block, is deleted first. False, with nothing changed, when no paragraph
 * can follow the block.
 */
function exitBelow(
  tr: Transaction,
  blockPos: number,
  dispatch: ((tr: Transaction) => void) | undefined,
  drop?: { from: number; to: number },
): boolean {
  const paragraph = tr.doc.type.schema.nodes.paragraph!;
  const $after = tr.doc.resolve(blockPos + tr.doc.nodeAt(blockPos)!.nodeSize);
  const next = $after.nodeAfter;
  const reuse = next?.type === paragraph && isNodeEmpty(next);
  if (!reuse && !$after.parent.canReplaceWith($after.index(), $after.index(), paragraph)) return false;
  if (!dispatch) return true;
  if (drop) tr.delete(drop.from, drop.to);
  const after = tr.mapping.map($after.pos);
  if (!reuse) tr.insert(after, paragraph.create());
  tr.setSelection(TextSelection.create(tr.doc, after + 1)).scrollIntoView();
  return true;
}
