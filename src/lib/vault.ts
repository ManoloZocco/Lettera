/**
 * Vault path logic: decides whether a file belongs to the vault and derives
 * the vault-relative key used as the document identity across devices.
 *
 * Pure on purpose — no Tauri, no store. Callers pass `caseInsensitive`
 * based on the platform (true on macOS/Windows, false on Linux).
 */

import { NEW_FILE } from "./path-utils";

/** Normalize separators and drop trailing ones (the root slash is kept). */
export function normalizeVaultPath(path: string): string {
  const unified = path.replace(/\\/g, "/");
  if (unified.length <= 1) return unified;
  return unified.replace(/\/+$/, "") || "/";
}

/** True when `filePath` sits strictly inside `vaultPath`. */
export function isInsideVault(
  vaultPath: string,
  filePath: string,
  caseInsensitive: boolean,
): boolean {
  return toVaultRelativePath(vaultPath, filePath, caseInsensitive) !== null;
}

/**
 * The path of `filePath` relative to the vault, with forward slashes and the
 * original casing. Null when there is no vault or the file lives outside it.
 */
export function toVaultRelativePath(
  vaultPath: string,
  filePath: string,
  caseInsensitive: boolean,
): string | null {
  if (!vaultPath || !filePath || filePath === NEW_FILE) return null;

  const vault = normalizeVaultPath(vaultPath);
  const file = normalizeVaultPath(filePath);

  const prefix = vault === "/" ? "/" : `${vault}/`;
  const haystack = caseInsensitive ? file.toLowerCase() : file;
  const needle = caseInsensitive ? prefix.toLowerCase() : prefix;

  if (!haystack.startsWith(needle)) return null;

  const relative = file.slice(prefix.length);
  return relative.length > 0 ? relative : null;
}
