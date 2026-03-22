import { useEffect, useCallback } from "react";
import { useAppStore, type AccentColor } from "@/stores/app-store";
import { getThemeById, PRIMARY_COLORS } from "@/lib/themes";

export type ThemeMode = "auto" | "light" | "dark" | "sepia" | "nord" | "solarized-dark" | "dracula" | "paper";
export type ResolvedTheme = Exclude<ThemeMode, "auto">;

function resolveTheme(mode: ThemeMode, systemDark: boolean): ResolvedTheme {
  if (mode === "auto") return systemDark ? "dark" : "light";
  return mode;
}

function applyThemeVariables(themeId: ResolvedTheme, accentColorId: AccentColor) {
  const theme = getThemeById(themeId);
  if (!theme) return;

  const root = document.documentElement;

  // Apply all theme variables
  for (const [key, value] of Object.entries(theme.variables)) {
    root.style.setProperty(key, value);
  }

  // Apply primary color override (always apply — the theme's default primary
  // is already in its variables, so a non-default primary simply overrides it)
  const primaryColor = PRIMARY_COLORS.find((a) => a.id === accentColorId);
  if (primaryColor) {
    root.style.setProperty("--primary", primaryColor.value);
    root.style.setProperty("--primary-foreground", primaryColor.foreground);
    root.style.setProperty("--ring", `color-mix(in srgb, ${primaryColor.value} 50%, transparent)`);
  }

  // Set data-theme for any remaining CSS selectors that reference it
  root.setAttribute("data-theme", themeId);
}

export function useTheme() {
  const themeMode = useAppStore((s) => s.settings.themeMode);
  const accentColor = useAppStore((s) => s.settings.accentColor);
  const setThemeMode = useAppStore((s) => s.setThemeMode);

  const applyTheme = useCallback(
    (mode: ThemeMode, accent: AccentColor) => {
      const systemDark = window.matchMedia(
        "(prefers-color-scheme: dark)"
      ).matches;
      const resolved = resolveTheme(mode, systemDark);
      applyThemeVariables(resolved, accent);
    },
    []
  );

  // Apply theme on mount and when mode or accent changes
  useEffect(() => {
    applyTheme(themeMode, accentColor);
  }, [themeMode, accentColor, applyTheme]);

  // Listen for system theme changes when in auto mode
  useEffect(() => {
    if (themeMode !== "auto") return;

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => applyTheme("auto", accentColor);
    mediaQuery.addEventListener("change", handler);
    return () => mediaQuery.removeEventListener("change", handler);
  }, [themeMode, accentColor, applyTheme]);

  return { themeMode, setThemeMode };
}
