import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

/**
 * Dialogue Focus extension for TipTap.
 *
 * Scans the document for quoted text (dialogue) patterns and adds
 * inline decorations with class `dialogue-text` to highlight them.
 *
 * When the `enabled` storage flag is true, the CSS class `.dialogue-focus`
 * on the container will dim everything except `.dialogue-text` spans.
 */

const DIALOGUE_FOCUS_KEY = new PluginKey("dialogueFocus");

/**
 * Regex patterns for dialogue delimiters.
 * We match content between:
 *   - Straight double quotes  "..."
 *   - Guillemets              «...»
 *   - Smart double quotes     \u201C...\u201D
 *   - Smart single quotes     \u2018...\u2019
 *
 * Each regex is non-greedy and allows multiline (no newline check needed
 * because ProseMirror text nodes don't cross block boundaries).
 */
const DIALOGUE_PATTERNS: RegExp[] = [
  /"[^"]+"/g,
  /\u00AB[^\u00BB]+\u00BB/g,       // «...»
  /\u201C[^\u201D]+\u201D/g,       // \u201C...\u201D
  /\u2018[^\u2019]+\u2019/g,       // \u2018...\u2019
];

function findDialogueRanges(
  doc: import("@tiptap/pm/model").Node,
): { from: number; to: number }[] {
  const ranges: { from: number; to: number }[] = [];

  doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;

    const text = node.text;

    for (const pattern of DIALOGUE_PATTERNS) {
      // Reset lastIndex for global regex
      pattern.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(text)) !== null) {
        const from = pos + match.index;
        const to = from + match[0].length;
        ranges.push({ from, to });
      }
    }
  });

  return ranges;
}

function buildDecorations(
  doc: import("@tiptap/pm/model").Node,
  enabled: boolean,
): DecorationSet {
  if (!enabled) return DecorationSet.empty;

  const ranges = findDialogueRanges(doc);
  const decorations = ranges.map(({ from, to }) =>
    Decoration.inline(from, to, { class: "dialogue-text" }),
  );

  return DecorationSet.create(doc, decorations);
}

export const DialogueFocus = Extension.create({
  name: "dialogueFocus",

  addStorage() {
    return {
      enabled: false,
    };
  },

  addProseMirrorPlugins() {
    const extension = this;

    return [
      new Plugin({
        key: DIALOGUE_FOCUS_KEY,
        state: {
          init(_, { doc }) {
            return buildDecorations(doc, extension.storage.enabled);
          },
          apply(tr, oldSet) {
            // Check if the enabled state changed via meta
            const meta = tr.getMeta(DIALOGUE_FOCUS_KEY);
            if (meta !== undefined) {
              return buildDecorations(tr.doc, meta.enabled);
            }

            // If document changed, rebuild decorations
            if (tr.docChanged) {
              return buildDecorations(tr.doc, extension.storage.enabled);
            }

            return oldSet;
          },
        },
        props: {
          decorations(state) {
            return DIALOGUE_FOCUS_KEY.getState(state) as DecorationSet;
          },
        },
      }),
    ];
  },
});

/** Helper to toggle dialogue focus from outside the editor */
export function setDialogueFocusEnabled(
  editor: import("@tiptap/core").Editor,
  enabled: boolean,
) {
  // Update the extension's storage via extensionManager
  const ext = editor.extensionManager.extensions.find(
    (e) => e.name === "dialogueFocus",
  );
  if (ext) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (ext.storage as any).enabled = enabled;
  }
  editor.view.dispatch(
    editor.state.tr.setMeta(DIALOGUE_FOCUS_KEY, { enabled }),
  );
}
