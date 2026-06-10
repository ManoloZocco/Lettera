import { useEffect, useRef, useState, type RefObject } from "react";
import { useAppStore, type AppSettings } from "@/stores/app-store";
import i18n from "@/i18n";
import { useTheme } from "@/hooks/useTheme";
import { useThemeScheduler } from "@/lib/hooks/useThemeScheduler";
import {
  getConfigDir,
  loadJsonFile,
  loadSettings,
  registerTrustedScope,
  saveJsonFile,
  saveSettings,
} from "@/lib/tauri";
import { joinPath } from "@/lib/path-utils";
import type { KeybindingsMap } from "@/lib/keybindings";
import type { SnippetsList } from "@/lib/snippets";
import type { WritingStats } from "@/lib/writing-stats";
import { applyRetention } from "@/lib/writing-stats";
import {
  SETTINGS_CHANGED_EVENT,
  type SettingsChangedPayload,
} from "@/lib/settings-window";

/** Cached config dir path — resolved once on startup, never changes. */
let cachedConfigDir: string | null = null;

async function getConfigDirCached(): Promise<string> {
  if (!cachedConfigDir) {
    cachedConfigDir = await getConfigDir();
    // Register the config dir as trusted so atomicWriteFile (keybindings, snippets,
    // writing-stats) can bypass the TRUSTED_SCOPES security gate.
    registerTrustedScope(cachedConfigDir).catch(() => {});
  }
  return cachedConfigDir;
}

/**
 * Creates a debounced Zustand subscriber that auto-saves a store slice
 * to a JSON file in the config directory.
 */
function subscribeAutoSaveJson<T>(
  selector: (state: ReturnType<typeof useAppStore.getState>) => T,
  filename: string,
  guardRef: RefObject<boolean>,
) {
  let timer: ReturnType<typeof setTimeout>;
  const unsub = useAppStore.subscribe(selector, (data) => {
    if (!guardRef.current) return;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      try {
        const dir = await getConfigDirCached();
        await saveJsonFile(joinPath(dir, filename), data);
      } catch (err) {
        console.error(`Failed to save ${filename}:`, err);
      }
    }, 500);
  });
  return () => {
    clearTimeout(timer);
    unsub();
  };
}

export function useAppConfiguration(): boolean {
  // Initialize theme system.
  useTheme();

  // Auto dark-mode schedule — must run AFTER useTheme() so it wins the last
  // write to `data-theme` when enabled, and restores the user's themeMode
  // choice when disabled.
  useThemeScheduler();

  const configLoadedRef = useRef(false);
  const suppressNextSettingsBroadcastRef = useRef(false);
  const windowLabelRef = useRef(useAppStore.getState().windowLabel);
  const [configLoaded, setConfigLoaded] = useState(false);

  useEffect(() => {
    return useAppStore.subscribe(
      (state) => state.windowLabel,
      (label) => {
        windowLabelRef.current = label;
      },
    );
  }, []);

  // Load persisted settings on startup.
  useEffect(() => {
    async function hydrateSettings() {
      const store = useAppStore.getState();
      try {
        const saved = await loadSettings();
        store.loadSettings(saved);
      } catch (err) {
        console.error("Failed to load settings:", err);
      }
      // The Rust-side struct only persists a subset of fields; the complete
      // settings live in settings.json (written by subscribeAutoSaveJson).
      // Merge it on top so fields like pomodoro/audio/typewriter survive
      // restarts even without a sync folder.
      try {
        const dir = await getConfigDirCached();
        const full = await loadJsonFile<Partial<AppSettings>>(joinPath(dir, "settings.json"));
        if (full) store.loadSettings(full);
      } catch (err) {
        console.error("Failed to load full settings.json:", err);
      }
      const { language } = useAppStore.getState().settings;
      if (language) store.setLanguage(language);
    }
    void hydrateSettings();
  }, []);

  // Load keybindings, snippets, and writing stats from config dir on startup.
  useEffect(() => {
    async function loadConfigFiles() {
      try {
        const dir = await getConfigDirCached();

        const [keybindings, snippets, writingStats] = await Promise.all([
          loadJsonFile<KeybindingsMap>(joinPath(dir, "keybindings.json")),
          loadJsonFile<SnippetsList>(joinPath(dir, "snippets.json")),
          loadJsonFile<WritingStats>(joinPath(dir, "writing-stats.json")),
        ]);

        if (keybindings) {
          useAppStore.getState().setKeybindings(keybindings);
        }
        if (snippets) {
          useAppStore.getState().setSnippets(snippets);
        }
        if (writingStats) {
          // Apply retention on load to aggregate old daily records into monthly.
          useAppStore.getState().setWritingStats(applyRetention(writingStats));
        }
      } catch (err) {
        console.error("Failed to load config files:", err);
      }

      // Mark loaded AFTER all config is set, so auto-save subscribers don't fire on initial hydration.
      configLoadedRef.current = true;
      setConfigLoaded(true);
    }
    loadConfigFiles();
  }, []);

  // Auto-save settings, keybindings, snippets, and stats on change.
  useEffect(() => {
    const unsubs = [
      subscribeAutoSaveJson((s) => s.settings, "settings.json", configLoadedRef),
      subscribeAutoSaveJson((s) => s.keybindings, "keybindings.json", configLoadedRef),
      subscribeAutoSaveJson((s) => s.snippets, "snippets.json", configLoadedRef),
      subscribeAutoSaveJson((s) => s.writingStats, "writing-stats.json", configLoadedRef),
    ];
    return () => unsubs.forEach((fn) => fn());
  }, []);

  // Sync the editor zoom multiplier to the `--editor-zoom` CSS variable on
  // the document root. `globals.css` picks it up on `.ProseMirror` via the
  // `zoom` property, so the scale is scoped to the editor content only.
  const editorZoom = useAppStore((s) => s.settings.editorZoom);
  useEffect(() => {
    document.documentElement.style.setProperty(
      "--editor-zoom",
      String(editorZoom ?? 1),
    );
  }, [editorZoom]);

  // Keep the existing settings auto-save via Tauri command (for Rust-side settings)
  // and broadcast changes to sibling windows so the main app reflects settings
  // changed from the standalone Settings window.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const unsub = useAppStore.subscribe(
      (state) => state.settings,
      (settings) => {
        if (!configLoadedRef.current) return;
        const shouldBroadcast = !suppressNextSettingsBroadcastRef.current;
        suppressNextSettingsBroadcastRef.current = false;
        clearTimeout(timer);
        timer = setTimeout(() => {
          saveSettings(settings).catch((err) =>
            console.error("Failed to save settings:", err),
          );

          if (!shouldBroadcast) return;
          import("@tauri-apps/api/event")
            .then(({ emit }) =>
              emit<SettingsChangedPayload>(SETTINGS_CHANGED_EVENT, {
                source: windowLabelRef.current,
                settings,
              }),
            )
            .catch(() => {});
        }, 500);
      },
    );
    return () => {
      clearTimeout(timer);
      unsub();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let unlisten: (() => void) | undefined;

    import("@tauri-apps/api/event")
      .then(({ listen }) =>
        listen<SettingsChangedPayload>(SETTINGS_CHANGED_EVENT, (event) => {
          const payload = event.payload;
          if (!payload || payload.source === windowLabelRef.current) return;

          suppressNextSettingsBroadcastRef.current = true;
          const store = useAppStore.getState();
          store.syncSettings(payload.settings);
          if (payload.settings.language) {
            void i18n.changeLanguage(payload.settings.language);
          }
        }),
      )
      .then((cleanup) => {
        if (cancelled) cleanup();
        else unlisten = cleanup;
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);

  return configLoaded;
}
