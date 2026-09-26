/**
 * The single door a saved document goes through.
 *
 * Autosave, Ctrl+S, save-all, Card Mode: they all write the file their own
 * way, and then say so here. What happens next — mirroring the document to the
 * other devices, keeping a version of it — lives behind this one call, so a
 * new save path cannot quietly skip half of it.
 */

import { pushSavedFile } from "@/lib/vault-sync-bridge";
import { recordVersion } from "@/lib/history-store";

/**
 * Note that `filePath` now holds `content` on disk.
 *
 * Best-effort and non-blocking by design: neither sync nor history is worth
 * making somebody wait on a save, and a failure in either must not look like a
 * failed save.
 */
export function noteDocumentSaved(filePath: string, content: string): void {
  void pushSavedFile(filePath, content);
  void recordVersion(filePath, content);
}
