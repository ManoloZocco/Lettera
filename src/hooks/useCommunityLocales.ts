import { useEffect } from "react";
import { useAppStore } from "@/stores/app-store";

/**
 * Registers community translation bundles on every launch.
 *
 * They are read from the vault (`<vault>/.lettera/locales`) when one is
 * configured, and from Lettera's own config directory (`<configDir>/locales`)
 * otherwise. The bundles are runtime i18next resources and the language list
 * is transient store state, so this has to run at every startup — and again
 * whenever the vault changes, since that moves the folder they come from.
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
        const { loadCommunityLocales, resolveLocalesDir } = await import(
          "@/lib/community-locales"
        );
        const configDir = await getConfigDir();
        const languages = await loadCommunityLocales(
          resolveLocalesDir(vaultFolder, configDir),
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
