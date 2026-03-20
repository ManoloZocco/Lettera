import { useEffect, useCallback } from "react";
import { useAppStore } from "@/stores/app-store";

export type ThemeMode = "auto" | "light" | "dark" | "sepia";
export type ResolvedTheme = "light" | "dark" | "sepia";

function resolveTheme(mode: ThemeMode, systemDark: boolean): ResolvedTheme {
  if (mode === "auto") return systemDark ? "dark" : "light";
  return mode;
}

export function useTheme() {
  const themeMode = useAppStore((s) => s.settings.themeMode);
  const setThemeMode = useAppStore((s) => s.setThemeMode);

  const applyTheme = useCallback(
    (mode: ThemeMode) => {
      const systemDark = window.matchMedia(
        "(prefers-color-scheme: dark)"
      ).matches;
      const resolved = resolveTheme(mode, systemDark);
      document.documentElement.setAttribute("data-theme", resolved);
    },
    []
  );

  // Apply theme on mount and when mode changes
  useEffect(() => {
    applyTheme(themeMode);
  }, [themeMode, applyTheme]);

  // Listen for system theme changes when in auto mode
  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => {
      if (themeMode === "auto") {
        applyTheme("auto");
      }
    };
    mediaQuery.addEventListener("change", handler);
    return () => mediaQuery.removeEventListener("change", handler);
  }, [themeMode, applyTheme]);

  return { themeMode, setThemeMode };
}
