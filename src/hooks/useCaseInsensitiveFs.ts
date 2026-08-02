import { useDetectedPlatform } from "@/hooks/usePlatform";

/**
 * macOS and Windows compare paths case-insensitively, Linux does not.
 * Vault membership has to follow the filesystem, or the same file would be
 * a guest on one machine and not on another.
 *
 * Returns `null` until the platform is known (briefly, right after mount).
 * A hardcoded default would be a real risk here: on Linux, guessing
 * case-insensitive before the async platform check resolves can make
 * `isGuestFile` transiently misclassify a file whose path differs from the
 * vault folder only in case. Callers should treat `null` as "unknown yet"
 * and suppress vault-dependent UI rather than render a possibly-wrong
 * answer.
 */
export function useCaseInsensitiveFs(): boolean | null {
  const platform = useDetectedPlatform();
  if (platform === null) return null;
  return platform !== "linux";
}
