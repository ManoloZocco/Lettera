import { useEffect, useCallback } from "react";
import { useAppStore, type AccentColor } from "@/stores/app-store";
import { PRIMARY_COLORS, isDarkThemeId } from "@/lib/themes";

export type ThemeMode =
  | "auto"
  | "light"
  | "dark"
  | "sepia"
  | "paper"
  | "nord"
  | "dracula"
  | "solarized-dark"
  | "high-contrast-light"
  | "high-contrast-dark";
export type ResolvedTheme = Exclude<ThemeMode, "auto">;

function resolveTheme(mode: ThemeMode, systemDark: boolean): ResolvedTheme {
  if (mode === "auto") return systemDark ? "dark" : "light";
  return mode;
}

/** Themes that keep their own fixed palette: an accent would only lower their contrast. */
const FIXED_PALETTE_THEMES: ReadonlySet<ResolvedTheme> = new Set([
  "high-contrast-light",
  "high-contrast-dark",
]);

export function applyTheme(themeId: ResolvedTheme, accentColorId: AccentColor) {
  const root = document.documentElement;

  // Switch theme — CSS cascade handles the rest via [data-theme="xxx"] selectors
  root.setAttribute("data-theme", themeId);

  // The accent overrides --primary on every theme except the high-contrast
  // ones, with the shade made for light or dark backgrounds. --ring is not
  // touched: the themes define it as var(--primary), so it follows.
  const primaryColor = PRIMARY_COLORS.find((a) => a.id === accentColorId);
  if (primaryColor && !FIXED_PALETTE_THEMES.has(themeId)) {
    const dark = isDarkThemeId(themeId);
    root.style.setProperty("--primary", dark ? primaryColor.darkValue : primaryColor.value);
    root.style.setProperty(
      "--primary-foreground",
      dark ? primaryColor.darkForeground : primaryColor.foreground,
    );
  } else {
    root.style.removeProperty("--primary");
    root.style.removeProperty("--primary-foreground");
  }
  // Leftover from versions that set the ring inline.
  root.style.removeProperty("--ring");
}

export function useTheme() {
  const themeMode = useAppStore((s) => s.settings.themeMode);
  const accentColor = useAppStore((s) => s.settings.accentColor);
  const setThemeMode = useAppStore((s) => s.setThemeMode);

  const apply = useCallback(
    (mode: ThemeMode, accent: AccentColor) => {
      const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      const resolved = resolveTheme(mode, systemDark);
      applyTheme(resolved, accent);
    },
    [],
  );

  // Apply theme on mount and when mode or accent changes
  useEffect(() => {
    apply(themeMode, accentColor);
  }, [themeMode, accentColor, apply]);

  // Listen for system theme changes when in auto mode
  useEffect(() => {
    if (themeMode !== "auto") return;

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => apply("auto", accentColor);
    mediaQuery.addEventListener("change", handler);
    return () => mediaQuery.removeEventListener("change", handler);
  }, [themeMode, accentColor, apply]);

  return { themeMode, setThemeMode };
}
