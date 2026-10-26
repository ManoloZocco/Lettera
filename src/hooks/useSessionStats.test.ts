import { describe, it, expect, beforeEach } from "vitest";
import { Schema } from "@tiptap/pm/model";
import { resetSession, recordEditorUpdate, getSessionStats, getUnflushedSessionWords, flushToStore } from "./useSessionStats";
import { useAppStore } from "@/stores/app-store";
import { getTodayRecord } from "@/lib/writing-stats";

const schema = new Schema({
  nodes: {
    doc: { content: "paragraph+" },
    paragraph: { content: "text*" },
    text: {},
  },
});

const doc = (text: string) =>
  schema.node("doc", null, [schema.node("paragraph", null, text ? [schema.text(text)] : [])]);

const T0 = 1_000_000;

describe("session stats", () => {
  beforeEach(() => resetSession(T0));

  it("counts continuous typing as active time", () => {
    // Five keystrokes a second for ten seconds: every gap is 200 ms.
    let before = doc("");
    let now = T0;
    for (let i = 1; i <= 50; i++) {
      now += 200;
      const after = doc("x".repeat(i));
      recordEditorUpdate(before, after, true, now);
      before = after;
    }
    expect(getSessionStats(now).activeSeconds).toBe(10);
  });

  it("does not count a tab switch as words written", () => {
    const short = doc("one two");
    const long = doc("a b c d e f g h i j");

    recordEditorUpdate(doc("one"), short, true, T0 + 100);
    expect(getSessionStats(T0 + 100).wordsWritten).toBe(1);

    // Switching to a longer document re-emits "update" with an empty transaction.
    recordEditorUpdate(long, long, false, T0 + 200);
    // Typing in it measures the edit against its own previous state.
    recordEditorUpdate(long, doc("a b c d e f g h i j k"), true, T0 + 300);
    expect(getSessionStats(T0 + 300).wordsWritten).toBe(2);

    // Back and forth again: still only what was typed.
    recordEditorUpdate(short, short, false, T0 + 400);
    recordEditorUpdate(long, long, false, T0 + 500);
    expect(getSessionStats(T0 + 500).wordsWritten).toBe(2);
  });

  it("keeps the net count: deleting words takes them back off", () => {
    recordEditorUpdate(doc(""), doc("one two three"), true, T0 + 100);
    recordEditorUpdate(doc("one two three"), doc("one"), true, T0 + 200);
    expect(getSessionStats(T0 + 200).wordsWritten).toBe(1);
  });

  it("conta ogni parola di oggi una volta sola, anche quelle del primo minuto", () => {
    const wordsToday = () =>
      (getTodayRecord(useAppStore.getState().writingStats)?.wordsWritten ?? 0) + getUnflushedSessionWords();
    const start = wordsToday();

    recordEditorUpdate(doc(""), doc("uno due tre"), true, T0 + 1_000);
    expect(wordsToday() - start).toBe(3);

    flushToStore();
    expect(getUnflushedSessionWords()).toBe(0);
    expect(wordsToday() - start).toBe(3);

    recordEditorUpdate(doc("uno due tre"), doc("uno due tre quattro cinque"), true, T0 + 2_000);
    expect(wordsToday() - start).toBe(5);
  });
});
