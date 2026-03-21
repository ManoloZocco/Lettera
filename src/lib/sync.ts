/**
 * Sync utilities: timestamp wrapper for cross-device sync via cloud folder.
 */

// ── Types ────────────────────────────────────────────────

/** JSON config files that include a lastModified timestamp for conflict resolution */
export interface Timestamped {
  lastModified: number; // ms since epoch (Date.now())
}

/** Wraps any config data with a lastModified timestamp */
export function withTimestamp<T>(data: T): T & Timestamped {
  return { ...data, lastModified: Date.now() };
}
