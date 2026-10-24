import { getExtension } from "@/lib/path-utils";

/** Documents opened in the rich-text (TipTap) editor. */
export const RICH_TEXT_EXTENSIONS = ["md", "markdown", "mdx"] as const;

/** Documents converted to Markdown on open (import pipeline). */
export const IMPORT_EXTENSIONS = ["docx", "odt", "rtf"] as const;

/**
 * Extensions opened verbatim in the code view. Used for dialog filters and
 * file associations; any unknown or missing extension is also treated as code.
 */
export const CODE_EXTENSIONS: readonly string[] = [
  "txt", "text", "log", "csv", "tsv", "ini", "conf", "cfg", "env", "properties",
  "bat", "cmd", "ps1", "sh", "bash", "zsh", "fish",
  "py", "c", "h", "cpp", "cc", "cxx", "hpp", "hh", "rs", "go", "java", "kt",
  "js", "mjs", "cjs", "jsx", "ts", "tsx",
  "json", "jsonc", "yaml", "yml", "toml", "xml", "svg", "plist",
  "css", "scss", "less", "sql", "html", "htm",
  "php", "rb", "lua", "swift", "r", "pl",
];

export type OpenKind = "rich" | "import" | "code";

/** Decides how a (non-image) file is opened, based on its extension alone. */
export function classifyByExtension(path: string): OpenKind {
  const ext = getExtension(path);
  if ((RICH_TEXT_EXTENSIONS as readonly string[]).includes(ext)) return "rich";
  if ((IMPORT_EXTENSIONS as readonly string[]).includes(ext)) return "import";
  return "code";
}

/** Plain-text files that may be prose inside a Lettera project. */
export function isProjectProseCandidate(path: string): boolean {
  const ext = getExtension(path);
  return ext === "txt" || ext === "text";
}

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
