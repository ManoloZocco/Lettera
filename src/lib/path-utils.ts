/** Sentinel value for unsaved new documents */
export const NEW_FILE = "__new__";

export function getFileName(path: string): string {
  return path.split(/[/\\]/).pop() ?? "Untitled";
}

export function getFolderPath(path: string): string {
  return path.replace(/[/\\][^/\\]+$/, "");
}

export function stripExtension(name: string): string {
  return name.replace(/\.[^.]+$/, "");
}

export function getExtension(path: string): string {
  const name = path.split(/[/\\]/).pop() ?? "";
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

export function getPathSeparator(path: string): string {
  return path.includes("/") ? "/" : "\\";
}

export function joinPath(base: string, ...segments: string[]): string {
  const sep = getPathSeparator(base);
  return [base, ...segments].join(sep);
}
