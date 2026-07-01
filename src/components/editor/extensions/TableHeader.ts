import { TableHeader as BaseTableHeader } from "@tiptap/extension-table-header";

export const TableHeader = BaseTableHeader.extend({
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
