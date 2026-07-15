import type { AccentColor, FontFamily, LineHeight, EditorWidth, SpacingScale } from "@/stores/app-store";
import type { ThemeMode, ResolvedTheme } from "@/hooks/useTheme";

/** Theme metadata — color values now live in src/styles/themes/*.css */
export interface ThemeDefinition {
  id: ResolvedTheme;
  label: string;
}

const THEMES: ThemeDefinition[] = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "sepia", label: "Sepia" },
  { id: "paper", label: "Paper" },
  { id: "nord", label: "Nord" },
  { id: "dracula", label: "Dracula" },
  { id: "solarized-dark", label: "Solarized Dark" },
  { id: "high-contrast-light", label: "High Contrast Light" },
  { id: "high-contrast-dark", label: "High Contrast Dark" },
];

/** Theme ids that render on a dark background (for chrome that branches on it). */
const DARK_THEME_IDS: ReadonlySet<string> = new Set([
  "dark",
  "nord",
  "dracula",
  "solarized-dark",
  "high-contrast-dark",
]);

/** Whether a `data-theme` id is a dark theme (works for any string source). */
export function isDarkThemeId(id: string | null | undefined): boolean {
  return id != null && DARK_THEME_IDS.has(id);
}

/** Primary color presets — applied as --primary override via JS */
export const PRIMARY_COLORS: { id: AccentColor; labelKey: string; value: string; foreground: string }[] = [
  { id: "blue", labelKey: "themes.accent.blue", value: "#0075de", foreground: "#ffffff" },
  { id: "purple", labelKey: "themes.accent.purple", value: "#7c3aad", foreground: "#ffffff" },
  { id: "green", labelKey: "themes.accent.green", value: "#2a9d8f", foreground: "#ffffff" },
  { id: "teal", labelKey: "themes.accent.teal", value: "#0d9488", foreground: "#ffffff" },
  { id: "orange", labelKey: "themes.accent.orange", value: "#c77d1a", foreground: "#ffffff" },
  { id: "rose", labelKey: "themes.accent.rose", value: "#d6336c", foreground: "#ffffff" },
];

/** Line height numeric values */
export const LINE_HEIGHT_VALUES: Record<LineHeight, number> = {
  compact: 1.3,
  normal: 1.65,
  airy: 2,
};

/** Multipliers applied to the base rem spacing values in globals.css via calc(). */
export const SPACING_MULTIPLIERS: Record<SpacingScale, number> = {
  compact: 0.65,
  normal: 1,
  airy: 1.5,
};

/** Editor width CSS values */
export const EDITOR_WIDTH_VALUES: Record<EditorWidth, string> = {
  narrow: "55ch",
  normal: "65ch",
  wide: "80ch",
  full: "100%",
};

/** Bundled font families with their CSS stack (OS fonts are appended at runtime). */
export const FONT_FAMILIES: { id: FontFamily; label: string; labelKey?: string; css: string }[] = [
  { id: "Literata", label: "Literata", css: "Literata, Georgia, serif" },
  { id: "Inter", label: "Inter", css: "Inter, system-ui, sans-serif" },
  { id: "JetBrains Mono", label: "JetBrains Mono", css: "'JetBrains Mono', Consolas, monospace" },
  { id: "Special Elite", label: "Special Elite", css: "'Special Elite', Georgia, serif" },
  { id: "system", label: "System Default", labelKey: "themes.font.systemDefault", css: "system-ui, -apple-system, sans-serif" },
];

/** CSS `font-family` stack for the editor (bundled + system default + `os:` names). */
export function resolveEditorFontCss(fontFamily: FontFamily | string): string {
  const bundled = FONT_FAMILIES.find((f) => f.id === fontFamily);
  if (bundled) return bundled.css;
  if (typeof fontFamily === "string" && fontFamily.startsWith("os:")) {
    const name = fontFamily.slice(3);
    const quoted = /[\s",]/.test(name) ? `"${name.replace(/"/g, '\\"')}"` : name;
    return `${quoted}, system-ui, sans-serif`;
  }
  return FONT_FAMILIES[0]?.css ?? "Literata, Georgia, serif";
}

/** All theme options for the appearance picker (Auto + all themes) */
export const ALL_THEME_OPTIONS: { value: ThemeMode; labelKey: string }[] = [
  { value: "auto", labelKey: "themes.auto" },
  ...THEMES.map((t) => ({ value: t.id as ThemeMode, labelKey: `themes.${t.id}` })),
];
