import { useEffect } from "react";
import { useAppStore } from "@/stores/app-store";
import type { ThemeMode, ResolvedTheme } from "@/hooks/useTheme";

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
export function isWithinDarkWindow(nowMinutes: number, from: number, to: number): boolean {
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

function setDataTheme(value: ResolvedTheme): void {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-theme", value);
}

/**
 * When `settings.themeSchedule.enabled` is true, override the applied theme
 * (`<html data-theme>`) based on the current time. When the schedule is off,
 * restore the user's explicit `themeMode` choice so we don't leave the DOM
 * stuck in a scheduled state.
 *
 * Must be mounted AFTER `useTheme()` in App.tsx so the scheduler wins the
 * last write per tick. Accent color is untouched (it's applied as inline
 * CSS vars by `useTheme`, independent of the resolved theme).
 *
 * The hook ticks every 30 s and on visibility-change to correct for sleep.
 */
export function useThemeScheduler(): void {
  const schedule = useAppStore((s) => s.settings.themeSchedule);
  const themeMode = useAppStore((s) => s.settings.themeMode);

  useEffect(() => {
    if (!schedule?.enabled) {
      setDataTheme(resolveUserTheme(themeMode));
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
      setDataTheme(dark ? "dark" : "light");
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
  }, [schedule?.enabled, schedule?.darkFrom, schedule?.darkTo, themeMode]);
}
