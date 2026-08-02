/**
 * Tab identities, kept apart from the section definitions so modules that
 * only need the ids (routing, deep links) don't pull in every section
 * component — and no import cycle forms.
 */
export const SETTINGS_TAB_IDS = [
  "appearance",
  "experience",
  "editor",
  "typewriter",
  "vaultData",
  "shortcuts",
  "snippets",
  "statistics",
  "pomodoro",
  "language",
  "export",
  "about",
] as const;

export type SettingsTabId = (typeof SETTINGS_TAB_IDS)[number];
