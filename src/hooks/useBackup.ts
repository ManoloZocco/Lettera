import { useEffect, useRef } from "react";
import { useAppStore } from "@/stores/app-store";
import { readFile, atomicWriteFile, createDirectory, readDirectory, deletePathPermanently, saveJsonFile } from "@/lib/tauri";
import { joinPath, NEW_FILE } from "@/lib/path-utils";
import { formatBackupTimestamp, getSnapshotsToPurge, disambiguateFileNames, SNAPSHOT_MANIFEST_NAME, type SnapshotManifest } from "@/lib/backup";

/**
 * Periodically backs up open files to the configured backup folder.
 * Creates delta snapshots: backup/<timestamp>/<filename>
 * Only runs when backupFolder is configured (non-empty).
 */
export function useBackup() {
  const backupFolder = useAppStore((s) => s.settings.backupFolder);
  const backupInterval = useAppStore((s) => s.settings.backupInterval);
  const runningRef = useRef(false);

  useEffect(() => {
    if (!backupFolder || backupInterval <= 0) return;

    async function runBackup() {
      if (runningRef.current) return;
      runningRef.current = true;

      try {
        // Read current settings from store to avoid stale closure values
        const { tabs, settings } = useAppStore.getState();
        const folder = settings.backupFolder;
        if (!folder) return;

        // Only back up tabs that have a real file path (not NEW_FILE)
        const filePaths = tabs
          .map((t) => t.path)
          .filter((p) => p !== NEW_FILE);

        if (filePaths.length === 0) return;

        const backupDir = joinPath(folder, "backup");
        const timestamp = formatBackupTimestamp();
        const snapshotDir = joinPath(backupDir, timestamp);

        // Ensure backup directory structure exists
        await createDirectory(snapshotDir);

        // Disambiguate files with repeated base names (e.g. a/readme.md + b/readme.md)
        const destNames = disambiguateFileNames(filePaths);

        // Copy all files to the snapshot directory in parallel
        const results = await Promise.allSettled(
          filePaths.map(async (filePath, i) => {
            const content = await readFile(filePath);
            await atomicWriteFile(joinPath(snapshotDir, destNames[i]!), content);
          })
        );
        const backedUp = results.filter((r) => r.status === "fulfilled").length;

        // If no files were backed up, remove the empty snapshot dir
        if (backedUp === 0) {
          try { await deletePathPermanently(snapshotDir); } catch { /* ignore */ }
          return;
        }

        // Write a manifest mapping snapshot copies back to their original
        // paths — the restore UI in Settings needs it to put files back.
        const manifest: SnapshotManifest = {
          createdAt: new Date().toISOString(),
          files: filePaths
            .map((originalPath, i) => ({ name: destNames[i]!, originalPath, ok: results[i]!.status === "fulfilled" }))
            .filter((f) => f.ok)
            .map(({ name, originalPath }) => ({ name, originalPath })),
        };
        try {
          await saveJsonFile(joinPath(snapshotDir, SNAPSHOT_MANIFEST_NAME), manifest);
        } catch {
          // Manifest is best-effort; the snapshot itself is already safe.
        }

        // Run retention cleanup
        try {
          const entries = await readDirectory(backupDir);
          const snapshotNames = entries
            .filter((e) => e.isDirectory)
            .map((e) => e.name);

          const toPurge = getSnapshotsToPurge(snapshotNames);
          await Promise.allSettled(
            toPurge.map((name) => deletePathPermanently(joinPath(backupDir, name)))
          );
        } catch {
          // Backup dir might not have old snapshots yet — that's fine
        }
      } catch (err) {
        console.error("Backup failed:", err);
      } finally {
        runningRef.current = false;
      }
    }

    // Run initial backup after a short delay, then on interval
    const initialTimer = setTimeout(runBackup, 5000);
    const interval = setInterval(runBackup, backupInterval);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [backupFolder, backupInterval]);
}
