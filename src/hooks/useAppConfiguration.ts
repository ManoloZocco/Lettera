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

  // Load all configurations, check for pending files, and handle skipStartScreen before app load.
  useEffect(() => {
    async function initApp() {
      const store = useAppStore.getState();
      try {
        const dir = await getConfigDirCached();

        // 1. Load settings, keybindings, snippets, and stats in parallel
        const [savedSettings, fullSettings, keybindings, snippets, writingStats] = await Promise.all([
          loadSettings().catch(() => null),
          loadJsonFile<Partial<AppSettings>>(joinPath(dir, "settings.json")).catch(() => null),
          loadJsonFile<KeybindingsMap>(joinPath(dir, "keybindings.json")).catch(() => null),
          loadJsonFile<SnippetsList>(joinPath(dir, "snippets.json")).catch(() => null),
          loadJsonFile<WritingStats>(joinPath(dir, "writing-stats.json")).catch(() => null),
        ]);

        // 2. Apply them to the store
        if (savedSettings) {
          store.loadSettings(savedSettings);
        }
        if (fullSettings) {
          store.loadSettings(fullSettings);
        }
        if (keybindings) {
          store.setKeybindings(keybindings);
        }
        if (snippets) {
          store.setSnippets(snippets);
        }
        if (writingStats) {
          store.setWritingStats(applyRetention(writingStats));
        }

        const { language } = store.settings;
        if (language) {
          store.setLanguage(language);
        }

        // 3. Check for pending files and handle skipStartScreen before marking loaded
        let pendingFiles: string[] = [];
        try {
          const { invoke } = await import("@tauri-apps/api/core");
          pendingFiles = await invoke<string[]>("get_pending_open_files");
        } catch {
          // Tauri or invoke not available (e.g. web/unit test environment)
        }

        if (pendingFiles.length > 0) {
          for (const file of pendingFiles) {
            await store.openFile(file);
          }
        } else {
          const { skipStartScreen } = store.settings;
          if (skipStartScreen) {
            store.newFile();
          }
        }

      } catch (err) {
        console.error("Failed to initialize app configuration:", err);
      } finally {
        // Mark loaded AFTER all config is set, so auto-save subscribers don't fire on initial hydration.
        configLoadedRef.current = true;
        setConfigLoaded(true);
      }
    }
    initApp();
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
