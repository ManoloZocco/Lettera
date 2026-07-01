import { TableCell as BaseTableCell } from "@tiptap/extension-table-cell";

export const TableCell = BaseTableCell.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      backgroundColor: {
        default: null as string | null,
        parseHTML: (element) => element.style.backgroundColor || null,
        renderHTML: (attributes) => {
          const backgroundColor = attributes.backgroundColor as string | null;
          return backgroundColor ? { style: `background-color: ${backgroundColor}` } : {};
        },
      },
    };
  },
});
