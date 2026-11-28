import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { SoundpackManifest } from "./audio";
import { mapCodeToKey } from "./audio-mapping";

/** The per-key packs under public/sounds, as audio.ts loads them. */
const PACKS = ["cherry-mx-black", "cherry-mx-brown"] as const;

function manifest(pack: string): Required<SoundpackManifest> {
  return JSON.parse(readFileSync(resolve(__dirname, `../../public/sounds/${pack}/manifest.json`), "utf8"));
}

/** Every key a typist presses: letters, digits, punctuation, editing and modifier keys. */
const CODES = [
  ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((c) => `Key${c}`),
  ..."0123456789".split("").map((d) => `Digit${d}`),
  "Space", "Enter", "Backspace", "Tab", "Escape", "CapsLock",
  "Minus", "Equal", "BracketLeft", "BracketRight", "Semicolon", "Quote", "Comma", "Period", "Slash",
  "Backslash", "IntlBackslash", "Backquote",
  "ShiftLeft", "ShiftRight", "AltLeft", "AltRight", "MetaLeft", "ControlLeft",
  "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown",
];

describe.each(PACKS)("sound pack %s", (pack) => {
  const m = manifest(pack);

  it("has every file its manifest names", () => {
    const files = [...Object.values(m.keys), ...m.default, ...Object.values(m.keysUp), ...m.defaultUp];
    const missing = files.filter((f) => !existsSync(resolve(__dirname, `../../public/sounds/${pack}/${f}`)));
    expect(missing).toEqual([]);
    expect(m.default.length).toBeGreaterThan(0);
  });

  it("has a sample for every key a typist presses", () => {
    const unmapped = CODES.filter((code) => !(mapCodeToKey(code)! in m.keys));
    expect(unmapped).toEqual([]);
  });

  it("has the release of the key's own recording, and default releases to lend", () => {
    for (const [key, up] of Object.entries(m.keysUp)) expect(up).toBe(m.keys[key]!.replace(".wav", "-up.wav"));
    expect(m.defaultUp.length).toBeGreaterThan(0);
    // Only a recording where no release stands out goes without (Brown's F9).
    expect(Object.keys(m.keys).length - Object.keys(m.keysUp).length).toBeLessThanOrEqual(1);
  });
});

describe("Cherry MX (Black ABS)", () => {
  const m = manifest("cherry-mx-black");

  it("gives each key its own recording, by PC scancode", () => {
    // Mechvibes names the files by scancode: 2 is "1", 16 is Q, 30 is A,
    // 43 is the backslash and 44 is Z.
    expect(m.keys["1"]).toBe("2.wav");
    expect(m.keys.q).toBe("16.wav");
    expect(m.keys.a).toBe("30.wav");
    expect(m.keys.z).toBe("44.wav");
    expect(m.keys["\\"]).toBe("43.wav");
    expect(m.keys.space).toBe("57.wav");
  });

  it("lets the ISO key next to Z sound like the backslash key", () => {
    expect(m.keys.intlBackslash).toBe(m.keys["\\"]);
  });

  it("uses a different recording for every letter", () => {
    const letters = "abcdefghijklmnopqrstuvwxyz".split("").map((l) => m.keys[l]);
    expect(new Set(letters).size).toBe(26);
  });
});
