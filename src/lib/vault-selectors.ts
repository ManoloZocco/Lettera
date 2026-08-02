/**
 * Derived vault questions the UI asks. Kept apart from `vault.ts` so the
 * path math stays free of product decisions.
 */

import { isInsideVault } from "./vault";
import { NEW_FILE } from "./path-utils";

/**
 * A guest file is a saved file open outside the vault. Unsaved tabs are not
 * guests: they have no path yet, so the badge would be meaningless.
 */
export function isGuestFile(
  vaultFolder: string,
  filePath: string,
  caseInsensitive: boolean,
): boolean {
  if (!vaultFolder || !filePath || filePath === NEW_FILE) return false;
  return !isInsideVault(vaultFolder, filePath, caseInsensitive);
}
