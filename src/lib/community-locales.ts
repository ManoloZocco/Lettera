import i18n from "@/i18n";
import { createDirectory, readDirectory, readFile, writeFile } from "@/lib/tauri";
import { joinPath } from "@/lib/path-utils";

export interface CommunityLanguage {
  code: string;
  name: string;
}

/** BCP-47-ish codes we accept as locale filenames: "de", "pt-BR", … */
const LOCALE_CODE_RE = /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/;

function displayNameFor(code: string): string {
  try {
    const name = new Intl.DisplayNames([code], { type: "language" }).of(code);
    if (name && name !== code) {
      return name.charAt(0).toUpperCase() + name.slice(1);
    }
  } catch {
    // Unknown code — fall through to the raw code
  }
  return code.toUpperCase();
}

/** Name of the Lettera-owned directory inside a vault folder. */
export const VAULT_CONFIG_DIR = ".lettera";

/**
 * Where new community translations are written.
 *
 * With a vault configured they travel with the vault, under
 * `<vault>/.lettera/locales`; otherwise they sit next to Lettera's own
 * configuration, in `<configDir>/locales`. The legacy cloud sync folder is
 * gone — its bundles are copied into this location on upgrade.
 */
export function resolveLocalesDir(
  vaultFolder: string,
  configDir: string,
): string {
  const vault = vaultFolder.trim();
  if (vault) return joinPath(vault, VAULT_CONFIG_DIR, "locales");
  return joinPath(configDir, "locales");
}

/**
 * Every folder community translations are *read* from, in load order —
 * later folders win for the same language code.
 *
 * The config dir is always read, so bundles dropped there (or rescued there
 * from the retired cloud folder) keep working after the user picks a vault;
 * the vault folder is layered on top, so a bundle shipped inside a vault
 * overrides the local one of the same code.
 */
export function resolveLocalesDirs(
  vaultFolder: string,
  configDir: string,
): string[] {
  const configLocales = joinPath(configDir, "locales");
  const vaultLocales = resolveLocalesDir(vaultFolder, configDir);
  return vaultLocales === configLocales
    ? [configLocales]
    : [configLocales, vaultLocales];
}

/**
 * One-off rescue of community bundles that lived in the retired cloud sync
 * folder: copy `<syncFolder>/locales/*.json` into `targetDir`, without
 * overwriting anything already there.
 *
 * Best-effort — a missing source folder or an unreadable file is not an error.
 * Returns the number of files copied.
 */
export async function copyLegacyLocales(
  syncFolder: string,
  targetDir: string,
): Promise<number> {
  const sourceDir = joinPath(syncFolder, "locales");

  let entries;
  try {
    entries = await readDirectory(sourceDir);
  } catch {
    return 0;
  }

  const jsonFiles = entries.filter(
    (e) => !e.isDirectory && e.name.endsWith(".json"),
  );
  if (jsonFiles.length === 0) return 0;

  try {
    await createDirectory(targetDir);
  } catch {
    // Already there, or not creatable — the per-file writes will tell us.
  }

  let copied = 0;
  for (const entry of jsonFiles) {
    const destination = joinPath(targetDir, entry.name);
    try {
      // Never clobber a bundle that already exists at the destination.
      await readFile(destination);
      continue;
    } catch {
      // Not there yet — go ahead and copy.
    }
    try {
      const raw = await readFile(joinPath(sourceDir, entry.name));
      await writeFile(destination, raw);
      copied++;
    } catch (err) {
      console.warn(`Could not copy legacy locale ${entry.name}:`, err);
    }
  }

  return copied;
}

/**
 * Load community translations from `<localesDir>/*.json` and register
 * them as i18next resource bundles. The language code is the filename
 * (e.g. `de.json` → `de`); the display name comes from an optional
 * `language.name` key inside the bundle, falling back to Intl.DisplayNames.
 *
 * Several folders can be passed (see `resolveLocalesDirs`): they are read in
 * order and a later folder wins for a language code an earlier one already
 * provided.
 *
 * Returns the list of successfully registered languages (empty when the
 * folders are missing or contain no valid bundles).
 */
export async function loadCommunityLocales(
  localesDir: string | string[],
): Promise<CommunityLanguage[]> {
  const dirs = Array.isArray(localesDir) ? localesDir : [localesDir];
  // Keyed by code so a later folder replaces an earlier folder's entry.
  const byCode = new Map<string, CommunityLanguage>();

  for (const dir of dirs) {
    let entries;
    try {
      entries = await readDirectory(dir);
    } catch {
      // No locales/ folder here — try the next layer
      continue;
    }

    for (const entry of entries) {
      if (entry.isDirectory || !entry.name.endsWith(".json")) continue;
      const code = entry.name.slice(0, -".json".length);
      if (!LOCALE_CODE_RE.test(code)) continue;

      try {
        const raw = await readFile(joinPath(dir, entry.name));
        const bundle = JSON.parse(raw) as Record<string, unknown>;
        // `deep: true, overwrite: true` — community bundles win over any
        // previously registered resources for the same code.
        i18n.addResourceBundle(code, "translation", bundle, true, true);
        const customName = bundle["language.name"];
        byCode.set(code, {
          code,
          name: typeof customName === "string" && customName ? customName : displayNameFor(code),
        });
      } catch (err) {
        console.warn(`Skipping invalid community locale ${entry.name}:`, err);
      }
    }
  }

  const languages = [...byCode.values()];
  languages.sort((a, b) => a.name.localeCompare(b.name));

  // If the active language just gained its bundle, re-apply it so
  // react-i18next re-renders with the new resources.
  const active = i18n.language;
  if (languages.some((l) => l.code === active)) {
    void i18n.changeLanguage(active);
  }

  return languages;
}
