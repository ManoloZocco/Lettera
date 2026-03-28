import type { AccentColor, FontFamily, LineHeight, EditorWidth } from "@/stores/app-store";
import type { ThemeMode, ResolvedTheme } from "@/hooks/useTheme";

/** Theme metadata — color values now live in src/styles/themes/*.css */
export interface ThemeDefinition {
  id: ResolvedTheme;
  label: string;
}

export const THEMES: ThemeDefinition[] = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "sepia", label: "Sepia" },
  { id: "nord", label: "Nord" },
  { id: "solarized-dark", label: "Solarized" },
  { id: "dracula", label: "Dracula" },
  { id: "paper", label: "Paper" },
];

/** Fast theme lookup by id */
const THEMES_MAP = new Map(THEMES.map((t) => [t.id, t]));
export function getThemeById(id: ResolvedTheme): ThemeDefinition | undefined {
  return THEMES_MAP.get(id);
}

/** Primary color presets — applied as --primary override via JS */
export const PRIMARY_COLORS: { id: AccentColor; labelKey: string; value: string; foreground: string }[] = [
  { id: "blue", labelKey: "themes.accent.blue", value: "#3b82f6", foreground: "#ffffff" },
  { id: "purple", labelKey: "themes.accent.purple", value: "#8b5cf6", foreground: "#ffffff" },
  { id: "green", labelKey: "themes.accent.green", value: "#22c55e", foreground: "#ffffff" },
  { id: "orange", labelKey: "themes.accent.orange", value: "#f97316", foreground: "#ffffff" },
  { id: "rose", labelKey: "themes.accent.rose", value: "#f43f5e", foreground: "#ffffff" },
  { id: "teal", labelKey: "themes.accent.teal", value: "#14b8a6", foreground: "#ffffff" },
];

/** Line height numeric values */
export const LINE_HEIGHT_VALUES: Record<LineHeight, number> = {
  compact: 1.4,
  normal: 1.6,
  airy: 1.8,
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
  ...THEMES.map((t) => ({ value: t.id as ThemeMode, labelKey: `themes.${t.id === "solarized-dark" ? "solarized" : t.id}` })),
];
