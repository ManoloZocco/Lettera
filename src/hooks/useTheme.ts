import { useEffect, useCallback } from "react";
import { useAppStore } from "@/stores/app-store";
import { THEMES, ACCENT_COLORS } from "@/lib/themes";

export type ThemeMode = "auto" | "light" | "dark" | "sepia" | "nord" | "solarized-dark" | "dracula" | "paper";
export type ResolvedTheme = Exclude<ThemeMode, "auto">;

function resolveTheme(mode: ThemeMode, systemDark: boolean): ResolvedTheme {
  if (mode === "auto") return systemDark ? "dark" : "light";
  return mode;
}

function applyThemeVariables(themeId: string, accentColorId: string) {
  const theme = THEMES.find((t) => t.id === themeId);
  if (!theme) return;

  const root = document.documentElement;

  // Apply all theme variables
  for (const [key, value] of Object.entries(theme.variables)) {
    root.style.setProperty(key, value);
  }

  // Apply accent color override if not the theme's default
  if (accentColorId !== "blue") {
    const accent = ACCENT_COLORS.find((a) => a.id === accentColorId);
    if (accent) {
      root.style.setProperty("--accent", accent.value);
      root.style.setProperty("--accent-foreground", accent.foreground);
      root.style.setProperty("--ring", `color-mix(in srgb, ${accent.value} 50%, transparent)`);
    }
  }

  // Set data-theme for any remaining CSS selectors that reference it
  root.setAttribute("data-theme", themeId);
}

export function useTheme() {
  const themeMode = useAppStore((s) => s.settings.themeMode);
  const accentColor = useAppStore((s) => s.settings.accentColor);
  const setThemeMode = useAppStore((s) => s.setThemeMode);

  const applyTheme = useCallback(
    (mode: ThemeMode, accent: string) => {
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
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => {
      if (themeMode === "auto") {
        applyTheme("auto", accentColor);
      }
    };
    mediaQuery.addEventListener("change", handler);
    return () => mediaQuery.removeEventListener("change", handler);
  }, [themeMode, accentColor, applyTheme]);

  return { themeMode, setThemeMode };
}
