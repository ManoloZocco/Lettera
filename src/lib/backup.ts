/**
 * Backup utilities: timestamp formatting, retention policy, snapshot manifest.
 */

/** Name of the per-snapshot manifest file mapping copies to original paths. */
export const SNAPSHOT_MANIFEST_NAME = "lettera-manifest.json";

export interface SnapshotManifestFile {
  /** File name inside the snapshot directory (possibly disambiguated). */
  name: string;
  /** Absolute path the file was backed up from. Empty string for unsaved scratch files. */
  originalPath: string;
  /** True for NEW_FILE (unsaved) tabs; restore UI opens them as new files. */
  isScratch?: boolean;
}

export interface SnapshotManifest {
  createdAt: string; // ISO date
  files: SnapshotManifestFile[];
}

/** Format current date/time as "YYYY-MM-DD_HHmm" for backup directory names */
export function formatBackupTimestamp(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
}

/** Parse a backup directory name back to a Date (returns null if invalid) */
export function parseBackupTimestamp(name: string): Date | null {
  const match = name.match(/^(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})$/);
  if (!match) return null;
  const [, year, month, day, hour, minute] = match;
  return new Date(
    parseInt(year!, 10),
    parseInt(month!, 10) - 1,
    parseInt(day!, 10),
    parseInt(hour!, 10),
    parseInt(minute!, 10),
  );
}

/**
 * Given a list of file paths, produce unique destination file names.
 * Duplicates get a numeric suffix: readme.md, readme_1.md, readme_2.md.
 */
export function disambiguateFileNames(filePaths: string[]): string[] {
  const nameCount = new Map<string, number>();
  const destNames: string[] = [];
  for (const filePath of filePaths) {
    const base = filePath.split(/[/\\]/).pop() ?? "unknown";
    const count = nameCount.get(base) ?? 0;
    nameCount.set(base, count + 1);
    if (count === 0) {
      destNames.push(base);
    } else {
      const dot = base.lastIndexOf(".");
      const name = dot > 0 ? `${base.slice(0, dot)}_${count}${base.slice(dot)}` : `${base}_${count}`;
      destNames.push(name);
    }
  }
  return destNames;
}

const MAX_SNAPSHOTS = 50;
const RETENTION_DAYS = 30;

/**
 * Returns the list of snapshot directory names that should be purged.
 * Retention: keep a snapshot if it is among the newest 50 OR less than 30 days old.
 */
export function getSnapshotsToPurge(snapshotNames: string[]): string[] {
  const now = Date.now();
  const cutoff = now - RETENTION_DAYS * 24 * 60 * 60 * 1000;

  // Parse and sort newest-first
  const parsed = snapshotNames
    .map((name) => ({ name, date: parseBackupTimestamp(name) }))
    .filter((s): s is { name: string; date: Date } => s.date !== null)
    .sort((a, b) => b.date.getTime() - a.date.getTime());

  const toPurge: string[] = [];
  for (let i = 0; i < parsed.length; i++) {
    const entry = parsed[i]!;
    const isAmongNewest = i < MAX_SNAPSHOTS;
    const isRecent = entry.date.getTime() >= cutoff;

    // Keep if among newest 50 OR less than 30 days old
    if (!isAmongNewest && !isRecent) {
      toPurge.push(entry.name);
    }
  }

  return toPurge;
}
