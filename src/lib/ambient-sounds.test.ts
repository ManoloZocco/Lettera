import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => {
  class Channel<T> {
    onmessage: (message: T) => void = () => {};
  }
  return { Channel, invoke: vi.fn() };
});

import { invoke } from "@tauri-apps/api/core";
import en from "@/locales/en.json";
import itLocale from "@/locales/it.json";
import {
  AMBIENT_GROUPS,
  AmbientNotDownloadedError,
  NOISE_CHOICES,
  NOISE_GROUP_LABEL_KEY,
  RECORDED_AMBIENT_IDS,
  loadAmbientSamples,
  migrateAmbientSound,
  parseAmbientSamples,
} from "./ambient-sounds";

const catalog = JSON.parse(
  readFileSync(resolve(__dirname, "../../src-tauri/ambient-catalog.json"), "utf8"),
) as { sounds: { id: string }[] };

describe("ambient catalog", () => {
  it("lists exactly the recordings the Rust catalog can download", () => {
    expect([...RECORDED_AMBIENT_IDS].sort()).toEqual(catalog.sounds.map((s) => s.id).sort());
  });

  it("shows every recording in Settings once", () => {
    const shown = AMBIENT_GROUPS.flatMap((g) => g.variants.map((v) => v.id));
    expect(shown.sort()).toEqual([...RECORDED_AMBIENT_IDS].sort());
  });

  it("has a label in both languages for every group, take and noise", () => {
    const keys = [
      ...AMBIENT_GROUPS.flatMap((g) => [g.labelKey, ...g.variants.map((v) => v.labelKey)]),
      NOISE_GROUP_LABEL_KEY,
      ...NOISE_CHOICES.map((n) => n.labelKey),
    ];
    for (const key of keys) {
      expect(en, key).toHaveProperty([key]);
      expect(itLocale, key).toHaveProperty([key]);
    }
  });
});

describe("migrateAmbientSound", () => {
  it("moves the retired synthesized sounds to the nearest recording", () => {
    expect(migrateAmbientSound("rain")).toBe("rain-countryside");
    expect(migrateAmbientSound("forest")).toBe("stream-forest");
  });

  it("keeps current values", () => {
    expect(migrateAmbientSound("none")).toBe("none");
    expect(migrateAmbientSound("whitenoise")).toBe("whitenoise");
    expect(migrateAmbientSound("brownnoise")).toBe("brownnoise");
    expect(migrateAmbientSound("cafe-tokyo")).toBe("cafe-tokyo");
  });

  it("turns anything unknown into no sound", () => {
    expect(migrateAmbientSound("ocean")).toBe("none");
    expect(migrateAmbientSound(undefined)).toBe("none");
    expect(migrateAmbientSound(42)).toBe("none");
  });
});

function encode(sampleRate: number, channels: number, samples: number[]): ArrayBuffer {
  const buf = new ArrayBuffer(8 + samples.length * 4);
  const view = new DataView(buf);
  view.setUint32(0, sampleRate, true);
  view.setUint32(4, channels, true);
  samples.forEach((s, i) => view.setFloat32(8 + i * 4, s, true));
  return buf;
}

describe("parseAmbientSamples", () => {
  it("reads the header and the interleaved samples", () => {
    const parsed = parseAmbientSamples(encode(48000, 2, [0.5, -0.5, 0.25, -0.25]));
    expect(parsed.sampleRate).toBe(48000);
    expect(parsed.channels).toBe(2);
    expect(Array.from(parsed.data)).toEqual([0.5, -0.5, 0.25, -0.25]);
  });

  it("rejects data that does not fill whole frames", () => {
    expect(() => parseAmbientSamples(encode(48000, 2, [0.1, 0.2, 0.3]))).toThrow();
    expect(() => parseAmbientSamples(encode(0, 2, []))).toThrow();
  });
});

describe("loadAmbientSamples", () => {
  it("reports a sound missing from the cache as not downloaded", async () => {
    vi.mocked(invoke).mockRejectedValueOnce("not-downloaded");
    await expect(loadAmbientSamples("cafe-tokyo")).rejects.toBeInstanceOf(AmbientNotDownloadedError);
  });

  it("passes other errors through", async () => {
    vi.mocked(invoke).mockRejectedValueOnce("Corrupt Ogg Vorbis data");
    await expect(loadAmbientSamples("cafe-tokyo")).rejects.toBe("Corrupt Ogg Vorbis data");
  });
});
