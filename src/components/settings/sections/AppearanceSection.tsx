import { useTheme, type ThemeMode } from "@/hooks/useTheme";
import { useAppStore } from "@/stores/app-store";
import { ALL_THEME_OPTIONS, ACCENT_COLORS } from "@/lib/themes";
import { Monitor, Sun, Moon, BookOpen, Snowflake, Eclipse, Ghost, Scroll } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

const THEME_ICONS: Record<ThemeMode, ReactNode> = {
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
  const { t } = useTranslation();
  const { themeMode, setThemeMode } = useTheme();
  const accentColor = useAppStore((s) => s.settings.accentColor);
  const setAccentColor = useAppStore((s) => s.setAccentColor);

  return (
    <div className="space-y-6">
      {/* Themes */}
      <div>
        <h3 className="text-xs font-medium text-foreground-secondary uppercase tracking-wider mb-3">
          {t("settings.appearance.theme")}
        </h3>
        <div className="grid grid-cols-4 gap-2">
          {ALL_THEME_OPTIONS.map((theme) => (
            <button
              key={theme.value}
              onClick={() => setThemeMode(theme.value)}
              className={`flex flex-col items-center gap-1.5 p-3 rounded-lg border transition-colors ${
                themeMode === theme.value
                  ? "border-accent bg-accent/10 text-accent"
                  : "border-border text-foreground-secondary hover:bg-foreground/5 hover:text-foreground"
              }`}
            >
              {THEME_ICONS[theme.value]}
              <span className="text-xs">{t(theme.labelKey)}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Accent color */}
      <div>
        <h3 className="text-xs font-medium text-foreground-secondary uppercase tracking-wider mb-3">
          {t("settings.appearance.accentColor")}
        </h3>
        <div className="flex gap-2">
          {ACCENT_COLORS.map((color) => (
            <button
              key={color.id}
              onClick={() => setAccentColor(color.id)}
              className={`w-7 h-7 rounded-full border-2 transition-all ${
                accentColor === color.id
                  ? "border-foreground scale-110"
                  : "border-transparent hover:scale-105"
              }`}
              style={{ backgroundColor: color.value }}
              title={t(color.labelKey)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
