/**
 * Version history: the second level of backup, the one that answers "what did
 * this paragraph say an hour ago" rather than "give me back yesterday's
 * folder".
 *
 * Versions live in `.lettera/history/<vault-relative path>/` inside the vault,
 * one directory per document. They are deliberately per-device and stay off
 * the network: every device builds its own while its owner writes, and
 * shipping them around would multiply the same information by the number of
 * machines.
 *
 * Pure on purpose. The writing and the pruning happen in `useVersionHistory`.
 */

import { extractFrontmatter, markdownToHtml, resolveImagePaths } from "./markdown";
import { HISTORY_DIR, isValidVaultKey } from "./vault-sync";

/** File extension every version is written with. */
const VERSION_EXTENSION = "md";

/** A document has to sit still this long before its state is worth keeping. */
export const IDLE_BEFORE_VERSION_MS = 60_000;

/** Or change by this much, in characters, which earns a version right away. */
export const CHANGE_THRESHOLD_CHARS = 400;

/** The history directory for one document, or null for a key we refuse. */
export function historyDirForKey(key: string): string | null {
  if (!isValidVaultKey(key)) return null;
  return `${HISTORY_DIR}/${key}`;
}

/** Name a version after the moment it captures: sortable, and readable. */
export function formatVersionName(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `_${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}` +
    `.${VERSION_EXTENSION}`
  );
}

/** Read a version file name back to the moment it captures. */
export function parseVersionName(name: string): Date | null {
  const match = name.match(/^(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})(\d{2})\.[A-Za-z]+$/);
  if (!match) return null;

  const [, year, month, day, hour, minute, second] = match;
  const date = new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second),
  );

  // A Date happily rolls month 13 into next January, so a name that is merely
  // shaped right would come back as a plausible moment. Only accept it when
  // every field survived the trip unchanged.
  const roundTrips =
    date.getFullYear() === Number(year) &&
    date.getMonth() === Number(month) - 1 &&
    date.getDate() === Number(day) &&
    date.getHours() === Number(hour) &&
    date.getMinutes() === Number(minute) &&
    date.getSeconds() === Number(second);

  return roundTrips ? date : null;
}

/**
 * Whether the current state deserves a version.
 *
 * Two ways in: the document has been still for a minute, so what is on screen
 * is a considered state rather than a half-typed word; or it has moved far
 * enough that losing the previous shape would hurt. Writing on every keystroke
 * would turn the history into noise and the vault into a landfill.
 */
export function shouldWriteVersion(input: {
  /** When the last version was written, or null when there is none yet. */
  lastVersionAt: number | null;
  /** When the document last changed. */
  lastChangeAt: number;
  /** How many characters separate the current text from the last version. */
  changedChars: number;
  now: number;
}): boolean {
  const { lastVersionAt, lastChangeAt, changedChars, now } = input;
  if (changedChars === 0) return false;

  // Never twice for the same state: a save that changed nothing since the last
  // version has nothing to add.
  if (lastVersionAt !== null && lastChangeAt <= lastVersionAt) return false;

  if (changedChars >= CHANGE_THRESHOLD_CHARS) return true;
  return now - lastChangeAt >= IDLE_BEFORE_VERSION_MS;
}

/**
 * A rough distance between two texts, in characters.
 *
 * Deliberately approximate: the difference in length when there is one, and a
 * count of the positions that differ when the two are the same length (a typo
 * fixed, a word swapped). It only has to answer "small edit or large one", and
 * a real diff on every keystroke would cost far more than the question is
 * worth.
 */
export function changedChars(before: string, after: string): number {
  if (before === after) return 0;

  const lengthDelta = Math.abs(after.length - before.length);
  if (lengthDelta > 0) return lengthDelta;

  let differing = 0;
  for (let i = 0; i < after.length; i++) {
    if (before[i] !== after[i]) differing++;
  }
  return differing;
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const WEEK_MS = 7 * DAY_MS;
const MONTH_MS = 30 * DAY_MS;

/**
 * Which versions to drop, by the tiers the design set out: everything from the
 * last 24 hours, then one an hour for a week, then one a day for a month.
 *
 * Inside a bucket the newest version survives, because it is the one closest
 * to what came next. Anything older than a month goes.
 */
export function versionsToPurge(names: string[], now: number = Date.now()): string[] {
  const dated = names
    .map((name) => ({ name, date: parseVersionName(name) }))
    .filter((entry): entry is { name: string; date: Date } => entry.date !== null)
    .sort((a, b) => b.date.getTime() - a.date.getTime());

  const purge: string[] = [];
  const keptBuckets = new Set<string>();

  for (const entry of dated) {
    const age = now - entry.date.getTime();

    if (age <= DAY_MS) continue; // Everything from the last day stays.

    if (age > MONTH_MS) {
      purge.push(entry.name);
      continue;
    }

    // One per bucket: hourly for the first week, daily after that.
    const bucketSize = age <= WEEK_MS ? HOUR_MS : DAY_MS;
    const bucket = `${bucketSize}:${Math.floor(entry.date.getTime() / bucketSize)}`;

    if (keptBuckets.has(bucket)) {
      purge.push(entry.name);
    } else {
      keptBuckets.add(bucket);
    }
  }

  return purge;
}

/**
 * What a restored version puts back in the editor. A version is the whole
 * file as it was saved, frontmatter included: the frontmatter goes back to
 * the tab, the body to the editor, with image paths resolved against the
 * document's folder the way opening the file does.
 */
export function restoredVersionContent(
  markdown: string,
  folderPath: string,
): { html: string; frontmatter: string | undefined } {
  const { frontmatter, body } = extractFrontmatter(markdown);
  return {
    html: resolveImagePaths(markdownToHtml(body), folderPath),
    frontmatter: frontmatter || undefined,
  };
}
