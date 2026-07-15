import i18n from "@/i18n";
import { readDirectory, readFile } from "@/lib/tauri";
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

/**
 * Load community translations from `<syncFolder>/locales/*.json` and register
 * them as i18next resource bundles. The language code is the filename
 * (e.g. `de.json` → `de`); the display name comes from an optional
 * `language.name` key inside the bundle, falling back to Intl.DisplayNames.
 *
 * Returns the list of successfully registered languages (empty when the
 * folder is missing or contains no valid bundles).
 */
export async function loadCommunityLocales(
  syncFolder: string,
): Promise<CommunityLanguage[]> {
  const localesDir = joinPath(syncFolder, "locales");

  let entries;
  try {
    entries = await readDirectory(localesDir);
  } catch {
    // No locales/ folder in the sync dir — nothing to load
    return [];
  }

  const languages: CommunityLanguage[] = [];

  for (const entry of entries) {
    if (entry.isDirectory || !entry.name.endsWith(".json")) continue;
    const code = entry.name.slice(0, -".json".length);
    if (!LOCALE_CODE_RE.test(code)) continue;

    try {
      const raw = await readFile(joinPath(localesDir, entry.name));
      const bundle = JSON.parse(raw) as Record<string, unknown>;
      // `deep: true, overwrite: true` — community bundles win over any
      // previously registered resources for the same code.
      i18n.addResourceBundle(code, "translation", bundle, true, true);
      const customName = bundle["language.name"];
      languages.push({
        code,
        name: typeof customName === "string" && customName ? customName : displayNameFor(code),
      });
    } catch (err) {
      console.warn(`Skipping invalid community locale ${entry.name}:`, err);
    }
  }

  languages.sort((a, b) => a.name.localeCompare(b.name));

  // If the active language just gained its bundle, re-apply it so
  // react-i18next re-renders with the new resources.
  const active = i18n.language;
  if (languages.some((l) => l.code === active)) {
    void i18n.changeLanguage(active);
  }

  return languages;
}
