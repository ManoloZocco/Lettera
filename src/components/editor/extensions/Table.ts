import { Table as BaseTable } from "@tiptap/extension-table";
import type { Node } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { changedRanges, forEachTouched } from "./changed-ranges";

export type TableBorderStyle = "all" | "horizontal" | "none";
export type TableAlign = "left" | "center" | "right";
export type TableValign = "top" | "middle" | "bottom";

export const TABLE_DEFAULTS = {
  padding: 8,
  lineHeight: 1.4,
  borderStyle: "all" as TableBorderStyle,
  borderColor: "#d0d0d0",
  borderWidth: 1,
  align: "left" as TableAlign,
  valign: "top" as TableValign,
};

const tableAppearanceKey = new PluginKey("tableAppearance");

/** The look of one table (padding, borders, alignment), or null when it has the defaults. */
function tableDecoration(node: Node, pos: number): Decoration | null {
  const attrs: Record<string, string> = {};
  const styleParts: string[] = [];

  const padding = node.attrs.padding as number;
  if (padding !== TABLE_DEFAULTS.padding) styleParts.push(`--table-padding: ${padding}px`);

  const lineHeight = node.attrs.lineHeight as number;
  if (lineHeight !== TABLE_DEFAULTS.lineHeight) styleParts.push(`--table-line-height: ${lineHeight}`);

  const borderColor = node.attrs.borderColor as string;
  if (borderColor !== TABLE_DEFAULTS.borderColor) styleParts.push(`--table-border-color: ${borderColor}`);

  const borderWidth = node.attrs.borderWidth as number;
  if (borderWidth !== TABLE_DEFAULTS.borderWidth) styleParts.push(`--table-border-width: ${borderWidth}px`);

  const align = node.attrs.align as TableAlign;
  if (align !== TABLE_DEFAULTS.align) styleParts.push(`--table-align: ${align}`);

  const valign = node.attrs.valign as TableValign;
  if (valign !== TABLE_DEFAULTS.valign) styleParts.push(`--table-valign: ${valign}`);

  if (styleParts.length > 0) attrs.style = styleParts.join("; ");

  const borderStyle = node.attrs.borderStyle as TableBorderStyle;
  if (borderStyle && borderStyle !== "all") attrs["data-border-style"] = borderStyle;

  return Object.keys(attrs).length > 0 ? Decoration.node(pos, pos + node.nodeSize, attrs) : null;
}

function buildTableAppearanceDecorations(doc: Node, tableType: string) {
  const decorations: Decoration[] = [];
  doc.descendants((node, pos) => {
    // Tables are blocks: no need to walk the text inside paragraphs.
    if (node.isTextblock) return false;
    if (node.type.name !== tableType) return true;
    const decoration = tableDecoration(node, pos);
    if (decoration) decorations.push(decoration);
    // Tables never nest, no need to descend.
    return false;
  });
  return DecorationSet.create(doc, decorations);
}

/**
 * Table extension extended with per-table appearance attributes (padding,
 * line-height, border style/color/width, cell alignment).
 *
 * Continuous values (padding, lineHeight, borderColor, borderWidth, align,
 * valign) are serialized as CSS custom properties in a `style` attribute so
 * globals.css / the export stylesheet can consume them with `var(...)`
 * fallbacks. `borderStyle` stays a discrete `data-border-style` attribute
 * because it changes *which* border sides are drawn, not a single CSS value.
 *
 * In the editor the table is rendered by prosemirror-tables' TableView (a
 * node view enabled by `resizable`), which ignores custom node attributes.
 * To make the appearance visible while editing we mirror it onto the
 * `.tableWrapper` element via node decorations.
 */
export const Table = BaseTable.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      padding: {
        default: TABLE_DEFAULTS.padding,
        parseHTML: (element) => {
          const raw = element.style.getPropertyValue("--table-padding");
          return raw ? parseInt(raw, 10) : TABLE_DEFAULTS.padding;
        },
        renderHTML: (attributes) => {
          const padding = attributes.padding as number;
          return padding !== TABLE_DEFAULTS.padding ? { style: `--table-padding: ${padding}px` } : {};
        },
      },
      lineHeight: {
        default: TABLE_DEFAULTS.lineHeight,
        parseHTML: (element) => {
          const raw = element.style.getPropertyValue("--table-line-height");
          return raw ? parseFloat(raw) : TABLE_DEFAULTS.lineHeight;
        },
        renderHTML: (attributes) => {
          const lineHeight = attributes.lineHeight as number;
          return lineHeight !== TABLE_DEFAULTS.lineHeight ? { style: `--table-line-height: ${lineHeight}` } : {};
        },
      },
      borderStyle: {
        default: TABLE_DEFAULTS.borderStyle,
        parseHTML: (element) =>
          (element.getAttribute("data-border-style") as TableBorderStyle) || TABLE_DEFAULTS.borderStyle,
        renderHTML: (attributes) => {
          const borderStyle = attributes.borderStyle as TableBorderStyle;
          return borderStyle !== TABLE_DEFAULTS.borderStyle ? { "data-border-style": borderStyle } : {};
        },
      },
      borderColor: {
        default: TABLE_DEFAULTS.borderColor,
        parseHTML: (element) => element.style.getPropertyValue("--table-border-color") || TABLE_DEFAULTS.borderColor,
        renderHTML: (attributes) => {
          const borderColor = attributes.borderColor as string;
          return borderColor !== TABLE_DEFAULTS.borderColor ? { style: `--table-border-color: ${borderColor}` } : {};
        },
      },
      borderWidth: {
        default: TABLE_DEFAULTS.borderWidth,
        parseHTML: (element) => {
          const raw = element.style.getPropertyValue("--table-border-width");
          return raw ? parseInt(raw, 10) : TABLE_DEFAULTS.borderWidth;
        },
        renderHTML: (attributes) => {
          const borderWidth = attributes.borderWidth as number;
          return borderWidth !== TABLE_DEFAULTS.borderWidth ? { style: `--table-border-width: ${borderWidth}px` } : {};
        },
      },
      align: {
        default: TABLE_DEFAULTS.align,
        parseHTML: (element) => (element.style.getPropertyValue("--table-align") as TableAlign) || TABLE_DEFAULTS.align,
        renderHTML: (attributes) => {
          const align = attributes.align as TableAlign;
          return align !== TABLE_DEFAULTS.align ? { style: `--table-align: ${align}` } : {};
        },
      },
      valign: {
        default: TABLE_DEFAULTS.valign,
        parseHTML: (element) =>
          (element.style.getPropertyValue("--table-valign") as TableValign) || TABLE_DEFAULTS.valign,
        renderHTML: (attributes) => {
          const valign = attributes.valign as TableValign;
          return valign !== TABLE_DEFAULTS.valign ? { style: `--table-valign: ${valign}` } : {};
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
            if (!tr.docChanged) return oldSet;
            // Decorations move with the text (and go with a deleted table);
            // only the tables an edit reached are looked at again.
            let set = (oldSet as DecorationSet).map(tr.mapping, tr.doc);
            forEachTouched(tr.doc, changedRanges(tr), tableType, (node, pos) => {
              const decoration = tableDecoration(node, pos);
              set = set.remove(set.find(pos, pos + node.nodeSize).filter((d) => d.from === pos));
              if (decoration) set = set.add(tr.doc, [decoration]);
            });
            return set;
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
