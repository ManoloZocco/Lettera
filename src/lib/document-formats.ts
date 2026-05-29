export const NATIVE_TEXT_EXTENSIONS = ["md", "markdown", "mdx", "txt"];

export interface SaveDialogFilter {
  name: string;
  extensions: string[];
}

export function getSaveDialogFilters(t: (key: string, options?: any) => string): SaveDialogFilter[] {
  return [
    { name: t("dialog.filter.md", { defaultValue: "Markdown (*.md)" }), extensions: ["md"] },
    { name: t("dialog.filter.markdown", { defaultValue: "Markdown (*.markdown)" }), extensions: ["markdown"] },
    { name: t("dialog.filter.mdx", { defaultValue: "MDX (*.mdx)" }), extensions: ["mdx"] },
    { name: t("dialog.filter.txt", { defaultValue: "Text Document (*.txt)" }), extensions: ["txt"] },
  ];
}
