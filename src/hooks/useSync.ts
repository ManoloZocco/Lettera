import { useEffect, useRef } from "react";
import { useAppStore } from "@/stores/app-store";
import { readFile, renamePath } from "@/lib/tauri";
import { joinPath } from "@/lib/path-utils";
import { mergeWritingStats } from "@/lib/writing-stats";
import type { Timestamped } from "@/lib/sync";
import type { KeybindingsMap } from "@/lib/keybindings";
import type { SnippetsList } from "@/lib/snippets";
import type { WritingStats } from "@/lib/writing-stats";
import { applyRetention } from "@/lib/writing-stats";

/**
 * The cloud config folder was retired when the vault was introduced: it now
 * only serves a one-off import, so nobody's settings are lost on upgrade.
 */
export function shouldRunLegacyImport(
  syncFolder: string,
  syncFolderMigrated: boolean,
  configLoaded: boolean,
): boolean {
  return Boolean(syncFolder) && !syncFolderMigrated && configLoaded;
}

/**
 * One-off import of config files from the legacy cloud sync folder, run once
 * per install so upgraders keep their settings after the vault replaces it.
 *
 * Must be called AFTER local config is loaded.
 * @param configLoaded - state signal that triggers sync load after local config is ready
 */
export function useSync(configLoaded: boolean) {
  const syncFolder = useAppStore((s) => s.settings.syncFolder);
  const syncFolderMigrated = useAppStore((s) => s.settings.syncFolderMigrated);
  const syncLoadedRef = useRef(false);

  // ── Phase 1: Load from sync folder on startup ──────────
  useEffect(() => {
    if (!shouldRunLegacyImport(syncFolder, syncFolderMigrated, configLoaded)) return;

    async function loadFromSync() {
      try {
        // Load sync folder files in parallel
        const [syncSettings, syncKeybindings, syncSnippets, syncStats] =
          await Promise.all([
            loadSyncFile<Record<string, unknown> & Timestamped>(
              syncFolder,
              "settings.json",
            ),
            loadSyncFile<KeybindingsMap & Timestamped>(
              syncFolder,
              "keybindings.json",
            ),
            loadSyncFile<SnippetsList & Timestamped>(
              syncFolder,
              "snippets.json",
            ),
            loadSyncFile<WritingStats>(syncFolder, "writing-stats.json"),
          ]);

        const store = useAppStore.getState();

        // Settings: last-write-wins (cloud wins on startup)
        if (syncSettings) {
          const { lastModified: _, ...settingsData } = syncSettings;
          store.loadSettings(settingsData);
        }

        // Keybindings: last-write-wins
        if (syncKeybindings) {
          const { lastModified: _, ...keybindingsData } = syncKeybindings;
          store.setKeybindings(keybindingsData as unknown as KeybindingsMap);
        }

        // Snippets: last-write-wins
        if (syncSnippets) {
          const { lastModified: _, ...snippetsData } = syncSnippets;
          store.setSnippets(snippetsData as unknown as SnippetsList);
        }

        // Writing stats: merge strategy (additive data)
        if (syncStats) {
          const localStats = store.writingStats;
          const merged = mergeWritingStats(localStats, syncStats);
          store.setWritingStats(applyRetention(merged));
        }

        // Community translations from <syncFolder>/locales/*.json
        try {
          const { loadCommunityLocales } = await import("@/lib/community-locales");
          const languages = await loadCommunityLocales(syncFolder);
          store.setCommunityLanguages(languages);
        } catch (err) {
          console.error("Failed to load community locales:", err);
        }
      } catch (err) {
        console.error("Failed to load from sync folder:", err);
      }

      syncLoadedRef.current = true;

      // The import has run: retire the cloud folder so it never runs again.
      const store = useAppStore.getState();
      store.setSyncFolderMigrated(true);
      store.setSyncFolder("");
    }

    loadFromSync();
  }, [syncFolder, syncFolderMigrated, configLoaded]);
}

// ── Helpers ──────────────────────────────────────────────

/**
 * Load a JSON file from the sync folder.
 * Returns null if the file doesn't exist.
 * If the file exists but is corrupt, renames it to .bak and returns null.
 */
async function loadSyncFile<T>(
  syncFolder: string,
  filename: string,
): Promise<T | null> {
  const path = joinPath(syncFolder, filename);

  let raw: string;
  try {
    raw = await readFile(path);
  } catch {
    // File doesn't exist — not an error
    return null;
  }

  try {
    return JSON.parse(raw) as T;
  } catch {
    // File exists but is corrupt JSON — rename to .bak
    console.warn(`Sync file corrupt: ${filename}, renaming to .bak`);
    try {
      await renamePath(path, `${path}.bak`);
    } catch {
      // Best-effort rename
    }
    return null;
  }
}
