import { useEffect, useState } from "react";
import { getDesktopPlatform } from "@/lib/platform";

/**
 * macOS and Windows compare paths case-insensitively, Linux does not.
 * Vault membership has to follow the filesystem, or the same file would be
 * a guest on one machine and not on another.
 */
export function useCaseInsensitiveFs(): boolean {
  const [caseInsensitive, setCaseInsensitive] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getDesktopPlatform()
      .then((platform) => {
        if (!cancelled) setCaseInsensitive(platform !== "linux");
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return caseInsensitive;
}
