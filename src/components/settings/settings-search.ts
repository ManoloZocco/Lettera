import { createContext, useContext, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { getSettingsSections, type SettingsTabId } from "./settings-sections";

/* ── Search context ─────────────────────────────────────
 * Provided by the Settings dialog / window. Each `SettingRow` consults it
 * to hide itself when the user's query doesn't match its label/description.
 */
export interface SettingsSearchCtx {
  /** Lower-cased query string. Empty string means "no filter". */
  query: string;
}

export const SettingsSearchContext = createContext<SettingsSearchCtx>({ query: "" });

export function useSettingsSearch(): SettingsSearchCtx {
  return useContext(SettingsSearchContext);
}

/** Returns true if the combined haystack matches the current search query. */
export function useMatchesSearch(...parts: Array<string | undefined>): boolean {
  const { query } = useSettingsSearch();
  if (!query) return true;
  const haystack = parts.filter(Boolean).join(" ").toLowerCase();
  return haystack.includes(query);
}

/**
 * Compute which tabs have at least one match for the current query, using the
 * `searchKeys` metadata declared by each section in settings-sections.tsx.
 *
 * When `query` is empty, every tab is considered visible.
 */
export function useVisibleSettingsTabs(
  query: string,
): Set<SettingsTabId> {
  const { t } = useTranslation();
  return useMemo(() => {
    const q = query.trim().toLowerCase();
    const sections = getSettingsSections();
    if (!q) return new Set(sections.map((s) => s.id));
    const visible = new Set<SettingsTabId>();
    for (const section of sections) {
      const resolved = [t(section.labelKey), ...section.searchKeys.map((k) => t(k))]
        .join(" ")
        .toLowerCase();
      if (resolved.includes(q)) visible.add(section.id);
    }
    return visible;
  }, [query, t]);
}
