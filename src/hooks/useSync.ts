import { useEffect, useRef } from "react";
import { useAppStore } from "@/stores/app-store";
import { readFile, saveJsonFile, renamePath } from "@/lib/tauri";
import { joinPath } from "@/lib/path-utils";
import { withTimestamp } from "@/lib/sync";
import { mergeWritingStats } from "@/lib/writing-stats";
import type { Timestamped } from "@/lib/sync";
import type { KeybindingsMap } from "@/lib/keybindings";
import type { SnippetsList } from "@/lib/snippets";
import type { WritingStats } from "@/lib/writing-stats";
import { applyRetention } from "@/lib/writing-stats";

/**
 * Load config files from sync folder on startup, then mirror changes
 * to sync folder on every store update.
 *
 * Must be called AFTER local config is loaded.
 * @param configLoaded - state signal that triggers sync load after local config is ready
 */
export function useSync(configLoaded: boolean) {
  const syncFolder = useAppStore((s) => s.settings.syncFolder);
  const syncLoadedRef = useRef(false);

  // ── Phase 1: Load from sync folder on startup ──────────
  useEffect(() => {
    if (!syncFolder || !configLoaded) return;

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
    }

    loadFromSync();
  }, [syncFolder, configLoaded]);

  // ── Phase 2: Mirror changes to sync folder ────────────
  useEffect(() => {
    if (!syncFolder) return;

    const unsubs = [
      subscribeSyncSave(
        (s) => s.settings,
        syncFolder,
        "settings.json",
        syncLoadedRef,
      ),
      subscribeSyncSave(
        (s) => s.keybindings,
        syncFolder,
        "keybindings.json",
        syncLoadedRef,
      ),
      subscribeSyncSave(
        (s) => s.snippets,
        syncFolder,
        "snippets.json",
        syncLoadedRef,
      ),
      subscribeSyncSave(
        (s) => s.writingStats,
        syncFolder,
        "writing-stats.json",
        syncLoadedRef,
      ),
    ];

    return () => unsubs.forEach((fn) => fn());
  }, [syncFolder]);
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

/**
 * Subscribe to a store slice and save it to the sync folder on change.
 * Uses debounce (500ms) and skips until sync load is complete.
 */
function subscribeSyncSave<T>(
  selector: (state: ReturnType<typeof useAppStore.getState>) => T,
  syncFolder: string,
  filename: string,
  guardRef: React.RefObject<boolean>,
) {
  let timer: ReturnType<typeof setTimeout>;
  const unsub = useAppStore.subscribe(selector, (data) => {
    if (!guardRef.current) return;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      try {
        const path = joinPath(syncFolder, filename);
        // For writing-stats, save as-is (merge handles conflicts)
        // For other files, wrap with lastModified timestamp
        const toSave =
          filename === "writing-stats.json" ? data : withTimestamp(data);
        await saveJsonFile(path, toSave);
      } catch (err) {
        console.error(`Failed to sync ${filename}:`, err);
      }
    }, 500);
  });
  return () => {
    clearTimeout(timer);
    unsub();
  };
}
