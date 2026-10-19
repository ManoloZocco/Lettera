/**
 * Sync types: the timestamp that cross-device sync via cloud folder compares.
 */

// ── Types ────────────────────────────────────────────────

/** JSON config files that include a lastModified timestamp for conflict resolution */
export interface Timestamped {
  lastModified: number; // ms since epoch (Date.now())
}
