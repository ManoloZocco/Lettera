import { Extension, Node, findParentNode, isNodeEmpty, mergeAttributes } from "@tiptap/core";
import type { EditorState, Transaction } from "@tiptap/pm/state";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

/** Every type the Markdown importer accepts (`> [!type]`), in menu order. */
export const CALLOUT_TYPES = ["note", "info", "tip", "success", "important", "warning", "caution", "error"] as const;

export type CalloutType = (typeof CALLOUT_TYPES)[number];

export interface CalloutOptions {
  HTMLAttributes: Record<string, unknown>;
  types: readonly CalloutType[];
  /** Shown on the empty last line of a callout, where Enter leaves it. Empty: no hint. */
  exitHint: string;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    callout: {
      setCallout: (attrs?: { type?: CalloutType }) => ReturnType;
      toggleCallout: (attrs?: { type?: CalloutType }) => ReturnType;
      /** Gives the callout around the selection this type, or wraps the selection in one. */
      setCalloutType: (type: CalloutType) => ReturnType;
      unsetCallout: () => ReturnType;
      /** Moves the cursor to a paragraph right below the callout around it. */
      exitCallout: () => ReturnType;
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
      exitHint: "",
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
      exitCallout:
        () =>
        ({ state, tr, dispatch }) => {
          const callout = findParentNode((node) => node.type.name === this.name)(state.selection);
          return callout !== undefined && exitBelow(tr, callout.pos, dispatch);
        },
    };
  },

  // The keys live in their own higher-priority extension: at the default
  // priority, the core keymap (Enter) and HardBreak (Mod-Enter) answer first.
  // Raising the node's own priority instead would put it before the
  // paragraph in the schema, making it the default block.
  addExtensions() {
    const name = this.name;
    return [
      Extension.create({
        name: "calloutKeys",
        priority: 101,
        addKeyboardShortcuts() {
          return {
            "Mod-Shift-c": () => this.editor.commands.toggleCallout({ type: "info" }),
            // Takes the place of the hard break ProseMirror gives Mod-Enter; a
            // link under the cursor still opens first (BubbleToolbar, capture phase).
            "Mod-Enter": () => this.editor.isActive(name) && this.editor.commands.exitCallout(),
            // Enter on the empty last line drops that line and continues below
            // the callout. The core keymap alone would lift the line out,
            // leaving the trailing paragraph after it as a second empty line.
            // Both keys check before running a command: TipTap dispatches a
            // command's transaction even when it returns false.
            Enter: () => {
              const line = emptyLastLine(this.editor.state, name);
              return (
                line !== null &&
                this.editor.commands.command(({ tr, dispatch }) => exitBelow(tr, line.calloutPos, dispatch, line))
              );
            },
          };
        },
      }),
    ];
  },

  addProseMirrorPlugins() {
    const { exitHint } = this.options;
    if (!exitHint) return [];
    return [
      new Plugin({
        key: new PluginKey("calloutExitHint"),
        props: {
          decorations: (state) => {
            if (!this.editor.isEditable) return null;
            const line = emptyLastLine(state, this.name);
            if (!line) return null;
            return DecorationSet.create(state.doc, [
              Decoration.node(line.from, line.to, { class: "lettera-callout-exit-hint", "data-placeholder": exitHint }),
            ]);
          },
        },
      }),
    ];
  },
});

/**
 * The empty paragraph holding a collapsed cursor, when it is the last line of
 * a callout that has something above it. A callout with only that line is
 * left to ProseMirror, whose Enter unwraps it.
 */
function emptyLastLine(state: EditorState, calloutName: string) {
  const { $from, empty } = state.selection;
  if (!empty || $from.depth < 2) return null;
  const line = $from.parent;
  const callout = $from.node(-1);
  if (line.type.name !== "paragraph" || !isNodeEmpty(line)) return null;
  if (callout.type.name !== calloutName || callout.childCount < 2) return null;
  if ($from.index(-1) !== callout.childCount - 1) return null;
  return { from: $from.before(), to: $from.after(), calloutPos: $from.before(-1) };
}

/**
 * Puts the cursor in an empty paragraph right after the callout at
 * `calloutPos`: the one already there (often the trailing paragraph the
 * editor keeps at the end), or a new one. `drop`, a range inside the
 * callout, is deleted first. False, with nothing changed, when no paragraph
 * can follow the callout.
 */
function exitBelow(
  tr: Transaction,
  calloutPos: number,
  dispatch: ((tr: Transaction) => void) | undefined,
  drop?: { from: number; to: number },
): boolean {
  const paragraph = tr.doc.type.schema.nodes.paragraph!;
  const $after = tr.doc.resolve(calloutPos + tr.doc.nodeAt(calloutPos)!.nodeSize);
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
