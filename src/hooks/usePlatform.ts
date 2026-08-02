import { useEffect, useState } from "react";
import { getDesktopPlatform, type Platform } from "@/lib/platform";

export type { Platform } from "@/lib/platform";

/**
 * Detects the desktop platform once, guarding against state updates after
 * unmount. Returns `null` until the async detection resolves, so callers
 * that need to tell "not yet known" apart from a real platform value (e.g.
 * to avoid guessing wrong) can do so. `usePlatform` below covers the common
 * case where a same-render fallback is acceptable.
 */
export function useDetectedPlatform(): Platform | null {
  const [platform, setPlatform] = useState<Platform | null>(null);

  useEffect(() => {
    let cancelled = false;
    getDesktopPlatform()
      .then((detected) => {
        if (!cancelled) setPlatform(detected);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return platform;
}

export function usePlatform(): Platform {
  return useDetectedPlatform() ?? "windows";
}
