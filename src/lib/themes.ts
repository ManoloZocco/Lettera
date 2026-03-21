import type { AccentColor, FontFamily, LineHeight, EditorWidth } from "@/stores/app-store";
import type { ThemeMode, ResolvedTheme } from "@/hooks/useTheme";

export interface ThemeDefinition {
  id: ResolvedTheme;
  label: string;
  variables: Record<string, string>;
}

export const THEMES: ThemeDefinition[] = [
  {
    id: "light",
    label: "Light",
    variables: {
      "--bg-primary": "#ffffff",
      "--bg-secondary": "#f5f5f5",
      "--bg-sidebar": "rgba(245, 245, 245, 0.80)",
      "--bg-titlebar": "rgba(245, 245, 245, 0.80)",
      "--text-primary": "#1a1a1a",
      "--text-secondary": "#6b7280",
      "--border": "#e5e7eb",
      "--accent": "#3b82f6",
      "--accent-foreground": "#ffffff",
      "--ring": "rgba(59, 130, 246, 0.5)",
      "--muted": "#f3f4f6",
      "--muted-foreground": "#6b7280",
      "--destructive": "#ef4444",
      "--scrollbar-thumb": "rgba(0, 0, 0, 0.15)",
      "--scrollbar-thumb-hover": "rgba(0, 0, 0, 0.30)",
    },
  },
  {
    id: "dark",
    label: "Dark",
    variables: {
      "--bg-primary": "#1a1a1a",
      "--bg-secondary": "#262626",
      "--bg-sidebar": "rgba(38, 38, 38, 0.80)",
      "--bg-titlebar": "rgba(38, 38, 38, 0.80)",
      "--text-primary": "#f5f5f5",
      "--text-secondary": "#9ca3af",
      "--border": "#374151",
      "--accent": "#60a5fa",
      "--accent-foreground": "#1a1a1a",
      "--ring": "rgba(96, 165, 250, 0.5)",
      "--muted": "#374151",
      "--muted-foreground": "#9ca3af",
      "--destructive": "#f87171",
      "--scrollbar-thumb": "rgba(255, 255, 255, 0.15)",
      "--scrollbar-thumb-hover": "rgba(255, 255, 255, 0.30)",
    },
  },
  {
    id: "sepia",
    label: "Sepia",
    variables: {
      "--bg-primary": "#f5f0e8",
      "--bg-secondary": "#ede6d9",
      "--bg-sidebar": "rgba(237, 230, 217, 0.80)",
      "--bg-titlebar": "rgba(237, 230, 217, 0.80)",
      "--text-primary": "#3d3229",
      "--text-secondary": "#7c6f5e",
      "--border": "#d4c9b8",
      "--accent": "#b8860b",
      "--accent-foreground": "#ffffff",
      "--ring": "rgba(184, 134, 11, 0.5)",
      "--muted": "#e8e0d0",
      "--muted-foreground": "#7c6f5e",
      "--destructive": "#c0392b",
      "--scrollbar-thumb": "rgba(61, 50, 41, 0.15)",
      "--scrollbar-thumb-hover": "rgba(61, 50, 41, 0.30)",
    },
  },
  {
    id: "nord",
    label: "Nord",
    variables: {
      "--bg-primary": "#2E3440",
      "--bg-secondary": "#3B4252",
      "--bg-sidebar": "rgba(59, 66, 82, 0.85)",
      "--bg-titlebar": "rgba(59, 66, 82, 0.85)",
      "--text-primary": "#D8DEE9",
      "--text-secondary": "#81A1C1",
      "--border": "#4C566A",
      "--accent": "#88C0D0",
      "--accent-foreground": "#2E3440",
      "--ring": "rgba(136, 192, 208, 0.5)",
      "--muted": "#434C5E",
      "--muted-foreground": "#81A1C1",
      "--destructive": "#BF616A",
      "--scrollbar-thumb": "rgba(216, 222, 233, 0.15)",
      "--scrollbar-thumb-hover": "rgba(216, 222, 233, 0.30)",
    },
  },
  {
    id: "solarized-dark",
    label: "Solarized",
    variables: {
      "--bg-primary": "#002B36",
      "--bg-secondary": "#073642",
      "--bg-sidebar": "rgba(7, 54, 66, 0.85)",
      "--bg-titlebar": "rgba(7, 54, 66, 0.85)",
      "--text-primary": "#839496",
      "--text-secondary": "#657B83",
      "--border": "#586E75",
      "--accent": "#B58900",
      "--accent-foreground": "#FDF6E3",
      "--ring": "rgba(181, 137, 0, 0.5)",
      "--muted": "#073642",
      "--muted-foreground": "#657B83",
      "--destructive": "#DC322F",
      "--scrollbar-thumb": "rgba(131, 148, 150, 0.15)",
      "--scrollbar-thumb-hover": "rgba(131, 148, 150, 0.30)",
    },
  },
  {
    id: "dracula",
    label: "Dracula",
    variables: {
      "--bg-primary": "#282A36",
      "--bg-secondary": "#343746",
      "--bg-sidebar": "rgba(52, 55, 70, 0.85)",
      "--bg-titlebar": "rgba(52, 55, 70, 0.85)",
      "--text-primary": "#F8F8F2",
      "--text-secondary": "#6272A4",
      "--border": "#44475A",
      "--accent": "#BD93F9",
      "--accent-foreground": "#282A36",
      "--ring": "rgba(189, 147, 249, 0.5)",
      "--muted": "#44475A",
      "--muted-foreground": "#6272A4",
      "--destructive": "#FF5555",
      "--scrollbar-thumb": "rgba(248, 248, 242, 0.15)",
      "--scrollbar-thumb-hover": "rgba(248, 248, 242, 0.30)",
    },
  },
  {
    id: "paper",
    label: "Paper",
    variables: {
      "--bg-primary": "#F5F0EB",
      "--bg-secondary": "#EAE3DA",
      "--bg-sidebar": "rgba(234, 227, 218, 0.85)",
      "--bg-titlebar": "rgba(234, 227, 218, 0.85)",
      "--text-primary": "#3B3228",
      "--text-secondary": "#8B7355",
      "--border": "#D4C9B8",
      "--accent": "#8B7355",
      "--accent-foreground": "#F5F0EB",
      "--ring": "rgba(139, 115, 85, 0.5)",
      "--muted": "#E0D7CA",
      "--muted-foreground": "#8B7355",
      "--destructive": "#C0392B",
      "--scrollbar-thumb": "rgba(59, 50, 40, 0.15)",
      "--scrollbar-thumb-hover": "rgba(59, 50, 40, 0.30)",
    },
  },
];

/** Fast theme lookup by id */
const THEMES_MAP = new Map(THEMES.map((t) => [t.id, t]));
export function getThemeById(id: ResolvedTheme): ThemeDefinition | undefined {
  return THEMES_MAP.get(id);
}

/** Accent color presets — applied as --accent override */
export const ACCENT_COLORS: { id: AccentColor; labelKey: string; value: string; foreground: string }[] = [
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

/** Bundled font families with their CSS stack */
export const FONT_FAMILIES: { id: FontFamily; label: string; labelKey?: string; css: string }[] = [
  { id: "Literata", label: "Literata", css: "Literata, Georgia, serif" },
  { id: "Inter", label: "Inter", css: "Inter, system-ui, sans-serif" },
  { id: "JetBrains Mono", label: "JetBrains Mono", css: "'JetBrains Mono', Consolas, monospace" },
  { id: "system", label: "System Default", labelKey: "themes.font.systemDefault", css: "system-ui, -apple-system, sans-serif" },
];

/** All theme options for the appearance picker (Auto + all themes) */
export const ALL_THEME_OPTIONS: { value: ThemeMode; labelKey: string }[] = [
  { value: "auto", labelKey: "themes.auto" },
  ...THEMES.map((t) => ({ value: t.id as ThemeMode, labelKey: `themes.${t.id === "solarized-dark" ? "solarized" : t.id}` })),
];
