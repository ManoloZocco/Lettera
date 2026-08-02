import { useEffect } from "react";
import { useAppStore } from "@/stores/app-store";

/**
 * Registers community translation bundles on every launch.
 *
 * They are read from Lettera's own config directory (`<configDir>/locales`)
 * and, when a vault is configured, from the vault (`<vault>/.lettera/locales`)
 * layered on top. The bundles are runtime i18next resources and the language
 * list is transient store state, so this has to run at every startup — and
 * again whenever the vault changes, since that adds or removes a layer.
 *
 * Called once per webview: the settings window is a separate JS context with
 * its own i18n instance and its own store, so it has to register the bundles
 * itself rather than receive the language list from the main window.
 *
 * @param configLoaded - wait for local config so `vaultFolder` is the real one
 */
export function useCommunityLocales(configLoaded: boolean) {
  const vaultFolder = useAppStore((s) => s.settings.vaultFolder);

  useEffect(() => {
    if (!configLoaded) return;
    let cancelled = false;

    async function load() {
      try {
        const { getConfigDir } = await import("@/lib/tauri");
        const { loadCommunityLocales, resolveLocalesDirs } = await import(
          "@/lib/community-locales"
        );
        const configDir = await getConfigDir();
        const languages = await loadCommunityLocales(
          resolveLocalesDirs(vaultFolder, configDir),
        );
        if (cancelled) return;
        useAppStore.getState().setCommunityLanguages(languages);
      } catch (err) {
        console.error("Failed to load community locales:", err);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [configLoaded, vaultFolder]);
}
