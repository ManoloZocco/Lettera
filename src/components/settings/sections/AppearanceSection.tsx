import { useTheme, type ThemeMode } from "@/hooks/useTheme";
import { useAppStore } from "@/stores/app-store";
import { ALL_THEME_OPTIONS, PRIMARY_COLORS } from "@/lib/themes";
import { Monitor, Sun, Moon, BookOpen, Eye, Check, Snowflake, Ghost, FileText, Palmtree } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { SearchableBlock, Toggle } from "../shared";

const THEME_ICONS: Record<ThemeMode, ReactNode> = {
  auto: <Monitor size={16} />,
  light: <Sun size={16} />,
  dark: <Moon size={16} />,
  sepia: <BookOpen size={16} />,
  paper: <FileText size={16} />,
  nord: <Snowflake size={16} />,
  dracula: <Ghost size={16} />,
  "solarized-dark": <Palmtree size={16} />,
  "high-contrast-light": <Eye size={16} />,
  "high-contrast-dark": <Eye size={16} />,
};

export function AppearanceSection() {
  const { t } = useTranslation();
  const { themeMode, setThemeMode } = useTheme();
  const accentColor = useAppStore((s) => s.settings.accentColor);
  const setAccentColor = useAppStore((s) => s.setAccentColor);
  const themeSchedule = useAppStore((s) => s.settings.themeSchedule);
  const setThemeSchedule = useAppStore((s) => s.setThemeSchedule);

  const themeLabels = ALL_THEME_OPTIONS.map((th) => t(th.labelKey)).join(" ");
  const accentLabels = PRIMARY_COLORS.map((c) => t(c.labelKey)).join(" ");

  return (
    <div className="space-y-6">
      {/* Themes */}
      <SearchableBlock terms={[t("settings.appearance.theme"), themeLabels]}>
        <div>
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
            {t("settings.appearance.theme")}
          </h3>
          <div className="grid grid-cols-3 gap-2">
            {ALL_THEME_OPTIONS.map((theme) => (
              <button
                key={theme.value}
                onClick={() => setThemeMode(theme.value)}
                aria-pressed={themeMode === theme.value}
                className={`relative flex flex-col items-center gap-1.5 p-3 rounded-lg border transition-colors ${
                  themeMode === theme.value
                    ? "border-primary bg-primary/12 text-primary shadow-[0_0_0_1px_var(--primary)]"
                    : "border-border text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
                }`}
              >
                {themeMode === theme.value && (
                  <span className="absolute right-2 top-2 text-primary" aria-hidden="true">
                    <Check size={12} />
                  </span>
                )}
                {THEME_ICONS[theme.value]}
                <span className="text-[11px] leading-tight text-center">{t(theme.labelKey)}</span>
              </button>
            ))}
          </div>
        </div>
      </SearchableBlock>

      {/* Accent color */}
      <SearchableBlock terms={[t("settings.appearance.accentColor"), accentLabels]}>
        <div>
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
            {t("settings.appearance.accentColor")}
          </h3>
          <div className="flex gap-2">
            {PRIMARY_COLORS.map((color) => (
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
      </SearchableBlock>

      {/* Theme scheduler */}
      <SearchableBlock
        terms={[
          t("settings.appearance.themeSchedule.title"),
          t("settings.appearance.themeSchedule.description"),
        ]}
      >
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                {t("settings.appearance.themeSchedule.title")}
              </h3>
              <p className="mt-1 text-[11px] text-muted-foreground/70">
                {t("settings.appearance.themeSchedule.description")}
              </p>
            </div>
            <Toggle
              checked={themeSchedule.enabled}
              onChange={(enabled) => setThemeSchedule({ enabled })}
            />
          </div>

          {themeSchedule.enabled && (
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                {t("settings.appearance.themeSchedule.from")}
                <input
                  type="time"
                  value={themeSchedule.darkFrom}
                  onChange={(e) => setThemeSchedule({ darkFrom: e.target.value })}
                  className="h-7 px-2 text-xs rounded-md border border-border bg-background text-foreground outline-hidden focus:border-primary tabular-nums"
                />
              </label>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                {t("settings.appearance.themeSchedule.to")}
                <input
                  type="time"
                  value={themeSchedule.darkTo}
                  onChange={(e) => setThemeSchedule({ darkTo: e.target.value })}
                  className="h-7 px-2 text-xs rounded-md border border-border bg-background text-foreground outline-hidden focus:border-primary tabular-nums"
                />
              </label>
            </div>
          )}
        </div>
      </SearchableBlock>
    </div>
  );
}
