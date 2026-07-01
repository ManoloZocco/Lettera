import { Table as BaseTable } from "@tiptap/extension-table";
import type { Node } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

export type TableDensity = "compact" | "comfortable" | "prose";
export type TableBorders = "all" | "horizontal" | "none";

const tableAppearanceKey = new PluginKey("tableAppearance");

function buildTableAppearanceDecorations(doc: Node, tableType: string) {
  const decorations: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name !== tableType) return true;
    const attrs: Record<string, string> = {};
    const density = node.attrs.density as TableDensity | undefined;
    const borders = node.attrs.borders as TableBorders | undefined;
    if (density && density !== "comfortable") attrs["data-density"] = density;
    if (borders && borders !== "all") attrs["data-borders"] = borders;
    if (Object.keys(attrs).length > 0) {
      decorations.push(Decoration.node(pos, pos + node.nodeSize, attrs));
    }
    // Tables never nest, no need to descend.
    return false;
  });
  return DecorationSet.create(doc, decorations);
}

/**
 * Table extension extended with per-table appearance attributes.
 *
 * `density` controls vertical spacing of rows, `borders` controls which grid
 * lines are drawn. Both are serialized as `data-*` attributes on the <table>
 * element (only when they differ from the default, to keep the HTML clean) so
 * they survive save/export; the styling lives in globals.css / the export
 * stylesheet.
 *
 * In the editor the table is rendered by prosemirror-tables' TableView (a node
 * view enabled by `resizable`), which ignores custom node attributes. To make
 * the presets visible while editing we mirror them onto the `.tableWrapper`
 * element via node decorations.
 */
export const Table = BaseTable.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      density: {
        default: "comfortable" as TableDensity,
        parseHTML: (element) =>
          (element.getAttribute("data-density") as TableDensity) || "comfortable",
        renderHTML: (attributes) => {
          const density = attributes.density as TableDensity;
          return density && density !== "comfortable" ? { "data-density": density } : {};
        },
      },
      borders: {
        default: "all" as TableBorders,
        parseHTML: (element) =>
          (element.getAttribute("data-borders") as TableBorders) || "all",
        renderHTML: (attributes) => {
          const borders = attributes.borders as TableBorders;
          return borders && borders !== "all" ? { "data-borders": borders } : {};
        },
      },
    };
  },

  addProseMirrorPlugins() {
    const parentPlugins = this.parent?.() ?? [];
    const tableType = this.name;
    return [
      ...parentPlugins,
      new Plugin({
        key: tableAppearanceKey,
        state: {
          init(_, { doc }) {
            return buildTableAppearanceDecorations(doc, tableType);
          },
          apply(tr, oldSet) {
            return tr.docChanged ? buildTableAppearanceDecorations(tr.doc, tableType) : oldSet;
          },
        },
        props: {
          decorations(state) {
            return tableAppearanceKey.getState(state) as DecorationSet;
          },
        },
      }),
    ];
  },
});
