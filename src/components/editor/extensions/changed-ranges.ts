import type { Node as ProsemirrorNode } from "@tiptap/pm/model";
import type { Transaction } from "@tiptap/pm/state";

/**
 * The ranges of the new document that a transaction replaced or retouched.
 * Plugins that decorate a few kinds of node use them to redo only what an
 * edit touched, instead of walking the whole document on every keystroke.
 * Like TipTap's getChangedRanges, plus attribute steps, which it misses.
 */
export function changedRanges(tr: Transaction): Array<[number, number]> {
  const ranges: Array<[number, number]> = [];
  tr.mapping.maps.forEach((map, i) => {
    const rest = tr.mapping.slice(i + 1);
    map.forEach((_oldStart, _oldEnd, newStart, newEnd) => {
      ranges.push([rest.map(newStart, -1), rest.map(newEnd, 1)]);
    });
    // Attribute steps (a table's border, a code block's language) change no
    // content and leave an empty map: take the node they point at.
    const step = tr.steps[i] as { pos?: number };
    if (typeof step.pos === "number") {
      const pos = rest.map(step.pos);
      ranges.push([pos, pos + 1]);
    }
  });
  return ranges;
}

/**
 * Calls `f` for every node named `name` that a changed range overlaps,
 * ancestors included (an edit inside a code block reaches the block).
 * Text blocks are not entered unless they are the node looked for.
 */
export function forEachTouched(
  doc: ProsemirrorNode,
  ranges: Array<[number, number]>,
  name: string,
  f: (node: ProsemirrorNode, pos: number) => void,
): void {
  const size = doc.content.size;
  for (const [from, to] of ranges) {
    const a = Math.max(0, Math.min(from, size));
    const b = Math.min(size, Math.max(to, a + 1));
    if (a >= b) continue;
    doc.nodesBetween(a, b, (node, pos) => {
      if (node.type.name === name) {
        f(node, pos);
        return false;
      }
      return !node.isTextblock;
    });
  }
}
