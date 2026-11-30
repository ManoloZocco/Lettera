/**
 * The theme the next launch paints before any app code has run.
 *
 * public/boot.js reads it from localStorage, under this key, and sets
 * `data-theme` and the accent on <html> before the stylesheet loads: without
 * it the first frame is the light default, a white flash on a dark desktop.
 * Keep the key and the shape in step with that script.
 */
export const BOOT_THEME_KEY = "lettera.boot.theme";

export interface BootTheme {
  /** The `data-theme` that was applied last. */
  theme: string;
  /** True when the theme is "auto": the next launch asks the system again. */
  followsSystem: boolean;
  primary?: string;
  primaryForeground?: string;
}

let lastWritten = "";

/** Saves the theme for the next launch; the same value twice is written once. */
export function rememberBootTheme(value: BootTheme): void {
  const json = JSON.stringify(value);
  if (json === lastWritten) return;
  try {
    localStorage.setItem(BOOT_THEME_KEY, json);
    lastWritten = json;
  } catch {
    // No storage (private mode, quota): the next launch starts from the
    // system's light or dark, as it did before this existed.
  }
}
