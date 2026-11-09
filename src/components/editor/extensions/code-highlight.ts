import type { Node as ProsemirrorNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, type Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import type { createLowlight } from "lowlight";
import { changedRanges, forEachTouched } from "./changed-ranges";

/**
 * Syntax highlighting of code blocks, in place of TipTap's lowlight plugin.
 *
 * Two differences, both for speed:
 *  - lowlight and highlight.js's common languages (~170 KB) load the first
 *    time a document has a code block, not with the app;
 *  - an edit re-highlights only the code blocks it touched, and a
 *    transaction that leaves the document alone (a cursor move) costs
 *    nothing. TipTap's plugin walked the whole document twice on every
 *    transaction and re-highlighted every block whenever one changed.
 *
 * The output is the same: inline decorations with highlight.js's classes,
 * with automatic detection when the language is missing or unknown.
 */

type Lowlight = ReturnType<typeof createLowlight>;
type HastNode = { type: string; value?: string; properties?: { className?: string[] }; children?: HastNode[] };

let lowlight: Lowlight | null = null;
let requested = false;
/** Editor views alive now: refreshed once lowlight arrives. */
const views = new Set<EditorView>();
const key = new PluginKey<DecorationSet>("codeHighlight");

function loadLowlight(): void {
  if (requested) return;
  requested = true;
  import("lowlight").then(
    ({ common, createLowlight }) => {
      lowlight = createLowlight(common);
      for (const view of views) {
        view.dispatch(view.state.tr.setMeta(key, "refresh").setMeta("addToHistory", false));
      }
    },
    (err) => {
      requested = false; // a later code block tries again
      console.error("Failed to load code highlighting:", err);
    },
  );
}

/** The highlighted spans of one block, as decorations starting at `start`. */
function blockDecorations(hl: Lowlight, node: ProsemirrorNode, start: number, defaultLanguage: string | null): Decoration[] {
  const text = node.textContent;
  if (!text) return [];
  const language: string | null = node.attrs.language || defaultLanguage;
  const tree = language && hl.registered(language) ? hl.highlight(language, text) : hl.highlightAuto(text);

  const decorations: Decoration[] = [];
  let pos = start;
  const walk = (nodes: HastNode[], classes: string[]) => {
    for (const child of nodes) {
      if (child.children) {
        walk(child.children, [...classes, ...(child.properties?.className ?? [])]);
      } else {
        const to = pos + (child.value?.length ?? 0);
        if (classes.length) decorations.push(Decoration.inline(pos, to, { class: classes.join(" ") }));
        pos = to;
      }
    }
  };
  walk(tree.children as HastNode[], []);
  return decorations;
}

function allDecorations(doc: ProsemirrorNode, name: string, defaultLanguage: string | null): DecorationSet {
  const decorations: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name === name) {
      if (lowlight) {
        for (const d of blockDecorations(lowlight, node, pos + 1, defaultLanguage)) decorations.push(d);
      } else {
        loadLowlight(); // the first code block: highlighting follows once it loads
      }
      return false;
    }
    // Code blocks hold only text: no need to look inside textblocks.
    return !node.isTextblock;
  });
  return DecorationSet.create(doc, decorations);
}

function updateDecorations(
  set: DecorationSet,
  tr: Transaction,
  name: string,
  defaultLanguage: string | null,
): DecorationSet {
  set = set.map(tr.mapping, tr.doc);
  const { doc } = tr;
  const blocks = new Map<number, ProsemirrorNode>();
  forEachTouched(doc, changedRanges(tr), name, (node, pos) => blocks.set(pos, node));
  if (blocks.size === 0) return set;
  if (!lowlight) {
    loadLowlight();
    return set;
  }
  const hl = lowlight;
  for (const [pos, node] of blocks) {
    const start = pos + 1;
    const end = pos + node.nodeSize - 1;
    set = set.remove(set.find(start, end)).add(doc, blockDecorations(hl, node, start, defaultLanguage));
  }
  return set;
}

export function CodeHighlightPlugin({ name, defaultLanguage }: { name: string; defaultLanguage: string | null }) {
  return new Plugin<DecorationSet>({
    key,
    state: {
      init: (_, { doc }) => allDecorations(doc, name, defaultLanguage),
      apply: (tr, set) => {
        if (tr.getMeta(key) === "refresh") return allDecorations(tr.doc, name, defaultLanguage);
        if (!tr.docChanged) return set;
        return updateDecorations(set, tr, name, defaultLanguage);
      },
    },
    view: (view) => {
      views.add(view);
      return { destroy: () => views.delete(view) };
    },
    props: {
      decorations: (state) => key.getState(state),
    },
  });
}
