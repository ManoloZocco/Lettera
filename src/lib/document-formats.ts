export const NATIVE_TEXT_EXTENSIONS = [
  "md", "markdown", "mdx", "txt", "text",
  "json", "html", "htm", "xml", "js", "ts",
  "css", "yaml", "yml", "toml", "ini", "conf",
  "log", "csv", "rtf"
];

export interface SaveDialogFilter {
  name: string;
  extensions: string[];
}

export function getSaveDialogFilters(
  t: (key: string, options?: { defaultValue?: string }) => string,
): SaveDialogFilter[] {
  return [
    { name: t("dialog.filter.md", { defaultValue: "Markdown (*.md)" }), extensions: ["md"] },
    { name: t("dialog.filter.markdown", { defaultValue: "Markdown (*.markdown)" }), extensions: ["markdown"] },
    { name: t("dialog.filter.mdx", { defaultValue: "MDX (*.mdx)" }), extensions: ["mdx"] },
    { name: t("dialog.filter.txt", { defaultValue: "Text Document (*.txt)" }), extensions: ["txt"] },
  ];
}
