/**
 * The local-to-network half of vault sync.
 *
 * Every local change enters here and nowhere else: a save, a rename, a
 * deletion. Keeping it to one door is what stops the file on disk and the
 * document in the CRDT from becoming two sources of truth.
 *
 * All of it is best-effort and silent. A device that cannot reach its peers is
 * still a working editor, so a failure here is logged and never surfaces as an
 * error over someone's writing.
 */

import { invoke } from "@tauri-apps/api/core";
import { getDesktopPlatform } from "@/lib/platform";
import { vaultSyncKey } from "@/lib/vault-sync";
import type { SyncDocumentMeta } from "@/stores/sync-store";

/**
 * Case sensitivity of this filesystem, resolved once.
 *
 * The React side has `useCaseInsensitiveFs` for the same question; this is the
 * same answer for code that runs outside a component.
 */
let caseInsensitivePromise: Promise<boolean> | null = null;

function isCaseInsensitiveFs(): Promise<boolean> {
  caseInsensitivePromise ??= getDesktopPlatform()
    .then((platform) => platform !== "linux")
    .catch(() => true);
  return caseInsensitivePromise;
}

/** Test seam: forget the cached platform answer. */
export function resetVaultSyncBridge() {
  caseInsensitivePromise = null;
}

/**
 * Whether documents should be moving right now: a vault is set and the P2P
 * layer is up. Without both, a local save is just a local save.
 */
async function syncTarget(filePath: string): Promise<string | null> {
  const [{ useAppStore }, { useSyncStore }] = await Promise.all([
    import("@/stores/app-store"),
    import("@/stores/sync-store"),
  ]);

  const { vaultFolder } = useAppStore.getState().settings;
  const { status, paused } = useSyncStore.getState();
  if (!vaultFolder || !status.running || paused) return null;

  return vaultSyncKey(vaultFolder, filePath, await isCaseInsensitiveFs());
}

/**
 * Mirror a file that was just written to disk into its synced document.
 *
 * The content is the markdown that landed on disk, so the document and the
 * file say the same thing.
 */
export async function pushSavedFile(filePath: string, content: string): Promise<void> {
  try {
    const key = await syncTarget(filePath);
    if (!key) return;
    await invoke<SyncDocumentMeta | null>("sync_upsert_file", { key, content });
  } catch (err) {
    console.warn("[Sync] Could not mirror the saved file:", err);
  }
}

/**
 * Move a document to the key its file just took.
 *
 * The document keeps its identity, so the history survives the rename instead
 * of restarting under a new name.
 */
export async function pushRenamedFile(oldPath: string, newPath: string): Promise<void> {
  try {
    const [from, to] = await Promise.all([syncTarget(oldPath), syncTarget(newPath)]);

    if (from && to) {
      await invoke("sync_rename_file", { from, to });
      return;
    }

    // A file renamed out of the perimeter (moved outside the vault, or given a
    // non-text extension) leaves the swarm; one renamed into it joins.
    if (from && !to) {
      await invoke("sync_delete_file", { key: from });
      return;
    }
    if (!from && to) {
      const { readFile } = await import("@/lib/tauri");
      await invoke("sync_upsert_file", { key: to, content: await readFile(newPath) });
    }
  } catch (err) {
    console.warn("[Sync] Could not follow the rename:", err);
  }
}

/** Tell peers a vault file is gone. */
export async function pushDeletedFile(filePath: string): Promise<void> {
  try {
    const key = await syncTarget(filePath);
    if (!key) return;
    await invoke("sync_delete_file", { key });
  } catch (err) {
    console.warn("[Sync] Could not propagate the deletion:", err);
  }
}
