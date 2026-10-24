import { classifyByExtension, isProjectProseCandidate, type OpenKind } from "@/lib/document-formats";
import { codeLanguageForPath, type CodeLanguageId } from "@/lib/code-languages";
import { readTextFile, type TextFileEncoding } from "@/lib/tauri";
import { getFolderPath } from "@/lib/path-utils";
import i18n from "@/i18n";

/** The tab fields that make a tab a code-view tab. */
export interface CodeTabFields {
  content: string;
  kind: "code";
  codeLanguage: CodeLanguageId;
  textEncoding: TextFileEncoding;
}

function isUnder(path: string, dir: string): boolean {
  const base = dir.replace(/[/\\]+$/, "");
  return path.startsWith(`${base}/`) || path.startsWith(`${base}\\`);
}

/**
 * How `path` opens: by extension, except that a `.txt` belonging to a Lettera
 * project stays a prose chapter in the rich-text editor.
 */
export async function resolveOpenKind(path: string, activeProjectDir: string | null): Promise<OpenKind> {
  const kind = classifyByExtension(path);
  if (kind !== "code" || !isProjectProseCandidate(path)) return kind;
  if (activeProjectDir && isUnder(path, activeProjectDir)) return "rich";
  try {
    const { findProjectRoot } = await import("@/lib/binder");
    if (await findProjectRoot(getFolderPath(path), 4)) return "rich";
  } catch {
    // No readable manifest — not a project.
  }
  return "code";
}

/** Reads `path` verbatim for the code view, keeping its encoding for the save. */
export async function loadCodeTabFields(path: string): Promise<CodeTabFields> {
  const { text, encoding, bom } = await readTextFile(path);
  return {
    content: text,
    kind: "code",
    codeLanguage: codeLanguageForPath(path),
    textEncoding: { encoding, bom },
  };
}

/** A user-facing message for a code file that could not be opened. */
export function codeOpenErrorMessage(err: unknown): string {
  const code = err instanceof Error ? err.message : String(err);
  if (code === "BINARY_FILE") return i18n.t("code.binaryFile");
  if (code === "FILE_TOO_LARGE") return i18n.t("import.fileTooLarge");
  return i18n.t("code.openFailed");
}
