/**
 * Tab identities, kept apart from the section definitions so modules that
 * only need the ids (routing, deep links) don't pull in every section
 * component — and no import cycle forms.
 */
export const SETTINGS_TAB_IDS = [
  "general",
  "appearance",
  "editor",
  "writingModes",
  "sounds",
  "vaultData",
  "shortcuts",
  "snippets",
  "dailyWriting",
  "language",
  "export",
  "about",
] as const;

export type SettingsTabId = (typeof SETTINGS_TAB_IDS)[number];

/** DOM ids that tie each tab to the one panel that shows its section. */
export const SETTINGS_PANEL_ID = "settings-panel";
export const settingsTabId = (id: SettingsTabId) => `settings-tab-${id}`;
