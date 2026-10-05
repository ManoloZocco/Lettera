import { describe, expect, it } from "vitest";
import { createSettingsSync, stableJson } from "./settings-sync";

type Settings = Record<string, unknown>;

describe("stableJson", () => {
  it("ignores the order of keys, at every depth", () => {
    expect(stableJson({ a: 1, b: { c: 2, d: [1, { e: 3, f: 4 }] } })).toBe(
      stableJson({ b: { d: [1, { f: 4, e: 3 }], c: 2 }, a: 1 }),
    );
    expect(stableJson({ a: 1 })).not.toBe(stableJson({ a: 2 }));
  });
});

describe("createSettingsSync", () => {
  it("ignores settings identical to the ones in force", () => {
    const sync = createSettingsSync();
    expect(sync.receive({ theme: "dark", volume: 0.5 }, { volume: 0.5, theme: "dark" })).toBe(false);
  });

  it("applies different settings and does not send them back", () => {
    const sync = createSettingsSync();
    const incoming = { theme: "dark", volume: 0.5 };
    expect(sync.receive(incoming, { theme: "light", volume: 0.5 })).toBe(true);
    expect(sync.shouldBroadcast({ volume: 0.5, theme: "dark" })).toBe(false);
  });

  it("still sends a real change made here afterwards", () => {
    const sync = createSettingsSync();
    sync.receive({ theme: "dark" }, { theme: "light" });
    expect(sync.shouldBroadcast({ theme: "sepia" })).toBe(true);
  });

  it("settles when two windows, each with listeners registered several times, exchange settings", () => {
    // The loop seen in development: hot reloads had left the editor with five
    // copies of its listeners, and the windows bounced the settings forever.
    interface Win { settings: Settings; sync: ReturnType<typeof createSettingsSync>; listeners: number }
    const a: Win = { settings: { theme: "light" }, sync: createSettingsSync(), listeners: 3 };
    const b: Win = { settings: { theme: "light" }, sync: createSettingsSync(), listeners: 3 };
    let messages = 0;
    const queue: { to: Win; settings: Settings }[] = [];

    /** A change in `from`: every copy of its listener may broadcast it. */
    const changed = (from: Win, to: Win) => {
      for (let i = 0; i < from.listeners; i++) {
        if (from.sync.shouldBroadcast(from.settings)) queue.push({ to, settings: from.settings });
      }
    };
    a.settings = { theme: "dark" };
    changed(a, b);
    while (queue.length && messages < 1000) {
      const { to, settings } = queue.shift()!;
      messages++;
      const from = to === a ? b : a;
      for (let i = 0; i < to.listeners; i++) {
        if (to.sync.receive(settings, to.settings)) {
          to.settings = { ...to.settings, ...settings };
          changed(to, from);
        }
      }
    }
    expect(messages).toBeLessThan(10);
    expect(b.settings).toEqual({ theme: "dark" });
  });
});
