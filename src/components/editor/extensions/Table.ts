import { Table as BaseTable } from "@tiptap/extension-table";

export type TableDensity = "compact" | "comfortable" | "prose";
export type TableBorders = "all" | "horizontal" | "none";

/**
 * Table extension extended with per-table appearance attributes.
 *
 * `density` controls vertical spacing of rows, `borders` controls which grid
 * lines are drawn. Both are serialized as `data-*` attributes on the <table>
 * element (only when they differ from the default, to keep the HTML clean) and
 * the actual styling lives in globals.css / the export stylesheet.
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
});
