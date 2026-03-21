import { useTheme, type ThemeMode } from "@/hooks/useTheme";
import { useAppStore } from "@/stores/app-store";
import type { AccentColor } from "@/stores/app-store";
import { THEMES, ACCENT_COLORS } from "@/lib/themes";
import { Monitor, Sun, Moon, BookOpen, Snowflake, Eclipse, Ghost, Scroll } from "lucide-react";
import type { ReactNode } from "react";

const THEME_ICONS: Record<string, ReactNode> = {
  auto: <Monitor size={16} />,
  light: <Sun size={16} />,
  dark: <Moon size={16} />,
  sepia: <BookOpen size={16} />,
  nord: <Snowflake size={16} />,
  "solarized-dark": <Eclipse size={16} />,
  dracula: <Ghost size={16} />,
  paper: <Scroll size={16} />,
};

export function AppearanceSection() {
  const { themeMode, setThemeMode } = useTheme();
  const accentColor = useAppStore((s) => s.settings.accentColor);
  const setAccentColor = useAppStore((s) => s.setAccentColor);

  const allThemes: { value: ThemeMode; label: string }[] = [
    { value: "auto", label: "Auto" },
    ...THEMES.map((t) => ({ value: t.id as ThemeMode, label: t.label })),
  ];

  return (
    <div className="space-y-6">
      {/* Themes */}
      <div>
        <h3 className="text-xs font-medium text-foreground-secondary uppercase tracking-wider mb-3">
          Theme
        </h3>
        <div className="grid grid-cols-4 gap-2">
          {allThemes.map((theme) => (
            <button
              key={theme.value}
              onClick={() => setThemeMode(theme.value)}
              className={`flex flex-col items-center gap-1.5 p-3 rounded-lg border transition-colors ${
                themeMode === theme.value
                  ? "border-accent bg-accent/10 text-accent"
                  : "border-border text-foreground-secondary hover:bg-foreground/5 hover:text-foreground"
              }`}
            >
              {THEME_ICONS[theme.value] ?? <Sun size={16} />}
              <span className="text-xs">{theme.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Accent color */}
      <div>
        <h3 className="text-xs font-medium text-foreground-secondary uppercase tracking-wider mb-3">
          Accent Color
        </h3>
        <div className="flex gap-2">
          {ACCENT_COLORS.map((color) => (
            <button
              key={color.id}
              onClick={() => setAccentColor(color.id as AccentColor)}
              className={`w-7 h-7 rounded-full border-2 transition-all ${
                accentColor === color.id
                  ? "border-foreground scale-110"
                  : "border-transparent hover:scale-105"
              }`}
              style={{ backgroundColor: color.value }}
              title={color.label}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
