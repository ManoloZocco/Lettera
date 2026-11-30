import { useEffect } from "react";
import { useAppStore } from "@/stores/app-store";
import { applyTheme, type ThemeMode, type ResolvedTheme } from "@/hooks/useTheme";
import { isDarkThemeId } from "@/lib/themes";

/**
 * Parse "HH:MM" -> minutes since midnight. Returns null for invalid strings.
 */
function parseTimeString(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mm = Number(m[2]);
  if (Number.isNaN(h) || Number.isNaN(mm)) return null;
  if (h < 0 || h > 23 || mm < 0 || mm > 59) return null;
  return h * 60 + mm;
}

/**
 * Returns true if `now` (in minutes since midnight) falls inside the
 * [from, to) window. Windows may wrap midnight (e.g. 20:00 → 07:00),
 * in which case "inside" means now >= from OR now < to.
 * An empty window (from === to) is treated as "never dark".
 */
function isWithinDarkWindow(nowMinutes: number, from: number, to: number): boolean {
  if (from === to) return false;
  if (from < to) return nowMinutes >= from && nowMinutes < to;
  return nowMinutes >= from || nowMinutes < to;
}

/**
 * Mirror of `useTheme`'s resolution: translate a stored `themeMode` into the
 * concrete `data-theme` value that should live on `<html>`.
 */
function resolveUserTheme(mode: ThemeMode): ResolvedTheme {
  if (mode !== "auto") return mode;
  const systemDark =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  return systemDark ? "dark" : "light";
}

/**
 * The theme to show inside the dark window: the user's own theme when it is
 * already dark, the high-contrast pair of a high-contrast theme, plain dark
 * otherwise. Outside the window the user's own theme applies untouched.
 */
export function darkCounterpart(theme: ResolvedTheme): ResolvedTheme {
  if (isDarkThemeId(theme)) return theme;
  if (theme === "high-contrast-light") return "high-contrast-dark";
  return "dark";
}

/**
 * When `settings.themeSchedule.enabled` is true, show a dark theme during the
 * dark window and the user's own `themeMode` choice the rest of the day. The
 * choice is never overridden outside the window, so picking Sepia or Paper
 * works with the schedule on. The accent is applied again with every switch,
 * because its shade differs between light and dark themes.
 *
 * Must be mounted AFTER `useTheme()` in App.tsx so the scheduler wins the
 * last write per tick.
 *
 * The hook ticks every 30 s and on visibility-change to correct for sleep.
 */
export function useThemeScheduler(enabled = true): void {
  const schedule = useAppStore((s) => s.settings.themeSchedule);
  const themeMode = useAppStore((s) => s.settings.themeMode);
  const accentColor = useAppStore((s) => s.settings.accentColor);

  useEffect(() => {
    // Until the configuration is read the store holds the defaults (see useTheme).
    if (!enabled) return;
    const own = resolveUserTheme(themeMode);
    if (!schedule?.enabled) {
      applyTheme(own, accentColor, themeMode === "auto");
      return;
    }

    // Fall back to the store defaults (20:00 / 07:00) if a user has
    // somehow persisted a malformed string.
    const from = parseTimeString(schedule.darkFrom) ?? 20 * 60;
    const to = parseTimeString(schedule.darkTo) ?? 7 * 60;

    const tick = () => {
      const now = new Date();
      const nowMinutes = now.getHours() * 60 + now.getMinutes();
      const dark = isWithinDarkWindow(nowMinutes, from, to);
      applyTheme(dark ? darkCounterpart(own) : own, accentColor);
    };
    tick();

    const interval = window.setInterval(tick, 30_000);
    const onVisibility = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled, schedule?.enabled, schedule?.darkFrom, schedule?.darkTo, themeMode, accentColor]);
}
