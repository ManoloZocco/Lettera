import { useTheme, type ThemeMode } from "@/hooks/useTheme";
import { useAppStore } from "@/stores/app-store";
import { ALL_THEME_OPTIONS, PRIMARY_COLORS } from "@/lib/themes";
import { Monitor, Sun, Moon, BookOpen, Eye, Check, Snowflake, Ghost, FileText, Palmtree } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { SearchableBlock } from "../shared";
import { Toggle } from "@/components/ui/Toggle";

const THEME_ICONS: Record<ThemeMode, ReactNode> = {
  auto: <Monitor aria-hidden="true" size={16} />,
  light: <Sun aria-hidden="true" size={16} />,
  dark: <Moon aria-hidden="true" size={16} />,
  sepia: <BookOpen aria-hidden="true" size={16} />,
  paper: <FileText aria-hidden="true" size={16} />,
  nord: <Snowflake aria-hidden="true" size={16} />,
  dracula: <Ghost aria-hidden="true" size={16} />,
  "solarized-dark": <Palmtree aria-hidden="true" size={16} />,
  "high-contrast-light": <Eye aria-hidden="true" size={16} />,
  "high-contrast-dark": <Eye aria-hidden="true" size={16} />,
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
  // The high-contrast themes keep a fixed palette and ignore the accent, so
  // the swatches say so instead of looking like they do nothing.
  const accentFixed = themeMode === "high-contrast-light" || themeMode === "high-contrast-dark";

  return (
    <div className="space-y-6">
      {/* Themes */}
      <SearchableBlock terms={[t("settings.appearance.theme"), themeLabels]}>
        <div>
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
            {t("settings.appearance.theme")}
          </h3>
          <div role="group" aria-label={t("settings.appearance.theme")} className="grid grid-cols-3 gap-2">
            {ALL_THEME_OPTIONS.map((theme) => (
              <button
                key={theme.value}
                type="button"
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
                    <Check aria-hidden="true" size={12} />
                  </span>
                )}
                <span aria-hidden="true">{THEME_ICONS[theme.value]}</span>
                <span className="text-caption leading-tight text-center">{t(theme.labelKey)}</span>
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
          <div role="group" aria-label={t("settings.appearance.accentColor")} className="flex gap-2">
            {PRIMARY_COLORS.map((color) => (
              <button
                key={color.id}
                type="button"
                onClick={() => setAccentColor(color.id)}
                aria-pressed={accentColor === color.id}
                aria-label={t(color.labelKey)}
                disabled={accentFixed}
                aria-describedby={accentFixed ? "accent-fixed-note" : undefined}
                className={`w-7 h-7 rounded-full border-2 transition-all ${
                  accentFixed ? "opacity-40 grayscale cursor-not-allowed " : ""
                }${
                  accentColor === color.id
                    ? "border-foreground scale-110"
                    : "border-transparent hover:scale-105"
                }`}
                style={{ backgroundColor: color.value }}
                title={t(color.labelKey)}
              />
            ))}
          </div>
          {accentFixed && (
            <p id="accent-fixed-note" className="mt-2 text-caption text-muted-foreground">
              {t("settings.appearance.accentColorFixed")}
            </p>
          )}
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
              <p className="mt-1 text-caption text-muted-foreground">
                {t("settings.appearance.themeSchedule.description")}
              </p>
              {themeSchedule.enabled && (
                <p className="mt-1 text-caption text-muted-foreground">
                  {t("settings.appearance.themeSchedule.note")}
                </p>
              )}
            </div>
            <Toggle
              label={t("settings.appearance.themeSchedule.title")}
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
                  className="h-7 px-2 text-xs rounded-md border border-control bg-background text-foreground outline-hidden focus:border-primary tabular-nums"
                />
              </label>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                {t("settings.appearance.themeSchedule.to")}
                <input
                  type="time"
                  value={themeSchedule.darkTo}
                  onChange={(e) => setThemeSchedule({ darkTo: e.target.value })}
                  className="h-7 px-2 text-xs rounded-md border border-control bg-background text-foreground outline-hidden focus:border-primary tabular-nums"
                />
              </label>
            </div>
          )}
        </div>
      </SearchableBlock>
    </div>
  );
}
