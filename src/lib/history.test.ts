import { describe, expect, it } from "vitest";
import {
  CHANGE_THRESHOLD_CHARS,
  IDLE_BEFORE_VERSION_MS,
  changedChars,
  formatVersionName,
  historyDirForKey,
  parseVersionName,
  restoredVersionContent,
  shouldWriteVersion,
  versionsToPurge,
} from "./history";

describe("restoredVersionContent", () => {
  it("il frontmatter resta frontmatter", () => {
    const restored = restoredVersionContent("---\ntitle: Prova\ntags: [a, b]\n---\n\nTesto\n", "/vault");
    expect(restored.frontmatter).toBe("---\ntitle: Prova\ntags: [a, b]\n---");
    expect(restored.html.trim()).toBe("<p>Testo</p>");
  });

  it("una versione senza frontmatter non ne inventa uno", () => {
    const restored = restoredVersionContent("Testo\n", "/vault");
    expect(restored.frontmatter).toBeUndefined();
    expect(restored.html.trim()).toBe("<p>Testo</p>");
  });
});

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** A version name for a moment `age` milliseconds before `now`. */
function nameAt(now: number, age: number): string {
  return formatVersionName(new Date(now - age));
}

describe("historyDirForKey", () => {
  it("gives each document its own folder under the vault", () => {
    expect(historyDirForKey("capitoli/uno.md")).toBe(".lettera/history/capitoli/uno.md");
  });

  it("refuses a key that would climb out of the vault", () => {
    expect(historyDirForKey("../fuori.md")).toBeNull();
    expect(historyDirForKey("/etc/passwd")).toBeNull();
  });
});

describe("version names", () => {
  it("round-trips a moment", () => {
    const moment = new Date(2026, 8, 5, 14, 32, 7);
    const name = formatVersionName(moment);

    expect(name).toBe("2026-09-05_143207.md");
    expect(parseVersionName(name)?.getTime()).toBe(moment.getTime());
  });

  it("sorts chronologically as plain strings", () => {
    const earlier = formatVersionName(new Date(2026, 8, 5, 9, 0, 0));
    const later = formatVersionName(new Date(2026, 8, 5, 14, 0, 0));

    expect([later, earlier].sort()).toEqual([earlier, later]);
  });

  it("ignores anything that is not a version", () => {
    expect(parseVersionName("uno.md")).toBeNull();
    expect(parseVersionName("lettera-manifest.json")).toBeNull();
    expect(parseVersionName("2026-13-45_999999.md")).toBeNull();
  });
});

describe("changedChars", () => {
  it("is zero for an untouched text", () => {
    expect(changedChars("Una riga", "Una riga")).toBe(0);
  });

  it("counts what was added or removed", () => {
    expect(changedChars("Una riga", "Una riga lunga")).toBe(6);
    expect(changedChars("Una riga lunga", "Una riga")).toBe(6);
  });

  it("still notices an edit that keeps the length", () => {
    expect(changedChars("gatto", "gatti")).toBe(1);
  });
});

describe("shouldWriteVersion", () => {
  const now = 1_800_000_000_000;

  it("keeps a document that has been still for a minute", () => {
    expect(
      shouldWriteVersion({
        lastVersionAt: null,
        lastChangeAt: now - IDLE_BEFORE_VERSION_MS,
        changedChars: 12,
        now,
      }),
    ).toBe(true);
  });

  it("does not write while the writing is still happening", () => {
    expect(
      shouldWriteVersion({
        lastVersionAt: null,
        lastChangeAt: now - 2000,
        changedChars: 12,
        now,
      }),
    ).toBe(false);
  });

  it("writes straight away when the document moved a lot", () => {
    expect(
      shouldWriteVersion({
        lastVersionAt: now - HOUR,
        lastChangeAt: now - 500,
        changedChars: CHANGE_THRESHOLD_CHARS,
        now,
      }),
    ).toBe(true);
  });

  it("has nothing to keep when nothing changed", () => {
    expect(
      shouldWriteVersion({
        lastVersionAt: now - HOUR,
        lastChangeAt: now - HOUR,
        changedChars: 0,
        now,
      }),
    ).toBe(false);
  });

  it("does not write the same state twice", () => {
    expect(
      shouldWriteVersion({
        lastVersionAt: now - 1000,
        lastChangeAt: now - 5000,
        changedChars: 800,
        now,
      }),
    ).toBe(false);
  });
});

describe("versionsToPurge", () => {
  const now = new Date(2026, 8, 5, 12, 0, 0).getTime();

  it("keeps everything from the last day", () => {
    const names = [
      nameAt(now, 5 * 60 * 1000),
      nameAt(now, 30 * 60 * 1000),
      nameAt(now, 2 * HOUR),
      nameAt(now, 20 * HOUR),
    ];

    expect(versionsToPurge(names, now)).toEqual([]);
  });

  it("thins the first week down to one an hour", () => {
    // Three versions inside the same hour (11:35, 11:45, 11:55), two days back.
    const base = 2 * DAY + 5 * 60 * 1000;
    const names = [
      nameAt(now, base),
      nameAt(now, base + 10 * 60 * 1000),
      nameAt(now, base + 20 * 60 * 1000),
    ];

    const purged = versionsToPurge(names, now);

    expect(purged).toHaveLength(2);
    expect(purged).not.toContain(names[0]); // the newest of the hour survives
  });

  it("thins the rest of the month down to one a day", () => {
    // Three versions inside one day (11:00, 08:00, 05:00), ten days back.
    const base = 10 * DAY + HOUR;
    const names = [nameAt(now, base), nameAt(now, base + 3 * HOUR), nameAt(now, base + 6 * HOUR)];

    const purged = versionsToPurge(names, now);

    expect(purged).toHaveLength(2);
    expect(purged).not.toContain(names[0]);
  });

  it("drops everything older than a month", () => {
    const old = nameAt(now, 31 * DAY);
    expect(versionsToPurge([old], now)).toEqual([old]);
  });

  it("leaves files that are not versions alone", () => {
    expect(versionsToPurge(["appunti.md", "lettera-manifest.json"], now)).toEqual([]);
  });
});
