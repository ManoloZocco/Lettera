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
