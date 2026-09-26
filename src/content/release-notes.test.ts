import { describe, it, expect } from "vitest";
import { releaseNotesUpTo, type ReleaseNote } from "./release-notes";

const note = (version: string): ReleaseNote => ({ version, date: "2026-09-26", highlights: [] });
const NOTES = [note("0.2.25"), note("0.2.24"), note("0.2.9"), note("0.2.2")];

describe("releaseNotesUpTo", () => {
  it("drops entries newer than the running build", () => {
    expect(releaseNotesUpTo(NOTES, "0.2.24").map((n) => n.version)).toEqual(["0.2.24", "0.2.9", "0.2.2"]);
  });

  it("compares numerically, not as text", () => {
    expect(releaseNotesUpTo(NOTES, "0.2.10").map((n) => n.version)).toEqual(["0.2.9", "0.2.2"]);
  });

  it("keeps an entry-less build on the notes before it", () => {
    expect(releaseNotesUpTo(NOTES, "0.2.26")[0]?.version).toBe("0.2.25");
  });

  it("shows everything when the version is unknown", () => {
    expect(releaseNotesUpTo(NOTES, "0.1.0")).toEqual(NOTES);
  });
});
