import { describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({ Channel: class {}, invoke: vi.fn() }));

import { AMBIENT_CHANNEL_IDS, channelOfVariant } from "./ambient-sounds";
import {
  MAX_MIX_NAME,
  MAX_SAVED_MIXES,
  activeChannels,
  applySavedMix,
  defaultAmbientMix,
  findActiveMix,
  migrateLegacyAmbientSound,
  nextMixName,
  normalizeAmbientMix,
  normalizeSavedMixes,
  validateMixName,
  type SavedAmbientMix,
} from "./ambient-mix";

const saved = (name: string, channels: SavedAmbientMix["channels"], id = name): SavedAmbientMix => ({
  id,
  name,
  channels,
});

describe("channels", () => {
  it("maps every variant to its channel", () => {
    expect(channelOfVariant("rain-courtyard")).toBe("rain");
    expect(channelOfVariant("brownnoise")).toBe("noise");
    expect(channelOfVariant("cafe-tokyo")).toBe("cafe");
    expect(channelOfVariant("nope")).toBeNull();
  });
});

describe("defaultAmbientMix", () => {
  it("has every channel off at half volume on its first variant", () => {
    const mix = defaultAmbientMix();
    expect(Object.keys(mix).sort()).toEqual([...AMBIENT_CHANNEL_IDS].sort());
    expect(mix.rain).toEqual({ on: false, volume: 0.5, variant: "rain-countryside" });
    expect(mix.noise).toEqual({ on: false, volume: 0.5, variant: "whitenoise" });
  });
});

describe("normalizeAmbientMix", () => {
  it("returns the default for anything that is not an object", () => {
    expect(normalizeAmbientMix(null)).toEqual(defaultAmbientMix());
    expect(normalizeAmbientMix("rain")).toEqual(defaultAmbientMix());
  });

  it("repairs values written by hand or by another version", () => {
    const mix = normalizeAmbientMix({
      rain: { on: true, volume: "0.8", variant: "rain-courtyard" },
      storm: { on: "yes", volume: 3, variant: "cafe-tokyo" },
      fireplace: { on: true, volume: -1 },
      stream: { volume: Number.NaN },
      thunderdome: { on: true, volume: 1, variant: "x" },
    });
    expect(mix.rain).toEqual({ on: true, volume: 0.8, variant: "rain-courtyard" });
    expect(mix.storm).toEqual({ on: false, volume: 1, variant: "storm-balcony" });
    expect(mix.fireplace).toEqual({ on: true, volume: 0, variant: "fireplace-room" });
    expect(mix.stream).toEqual({ on: false, volume: 0.5, variant: "stream-gentle" });
    expect(mix).not.toHaveProperty("thunderdome");
    expect(mix.waves).toEqual(defaultAmbientMix().waves);
  });
});

describe("normalizeSavedMixes", () => {
  it("drops mixes with no name or no valid channel and caps the list", () => {
    const many = Array.from({ length: 25 }, (_, i) => ({
      id: `m${i}`,
      name: `Mix ${i}`,
      channels: { rain: { volume: 0.4, variant: "rain-countryside" } },
    }));
    const out = normalizeSavedMixes([
      { id: "a", name: "", channels: { rain: { volume: 0.5, variant: "rain-countryside" } } },
      { id: "b", name: "Vuoto", channels: { rain: { volume: 0.5, variant: "waves-baltic" } } },
      ...many,
    ]);
    expect(out).toHaveLength(MAX_SAVED_MIXES);
    expect(out[0]!.name).toBe("Mix 0");
    expect(normalizeSavedMixes("nope")).toEqual([]);
  });

  it("trims long names and gives a missing id one", () => {
    const [mix] = normalizeSavedMixes([
      { name: "x".repeat(60), channels: { noise: { volume: 2, variant: "pinknoise" } } },
    ]);
    expect(mix!.name).toHaveLength(MAX_MIX_NAME);
    expect(mix!.id).toBeTruthy();
    expect(mix!.channels.noise).toEqual({ volume: 1, variant: "pinknoise" });
  });
});

describe("migrateLegacyAmbientSound", () => {
  it.each([
    ["rain", "rain", "rain-countryside"],
    ["forest", "stream", "stream-forest"],
    ["brownnoise", "noise", "brownnoise"],
    ["cafe-tokyo", "cafe", "cafe-tokyo"],
    ["waves-baltic", "waves", "waves-baltic"],
  ] as const)("turns %s into its channel, playing", (legacy, channel, variant) => {
    const { mix, playing } = migrateLegacyAmbientSound(legacy);
    expect(playing).toBe(true);
    expect(mix[channel]).toEqual({ on: true, volume: 0.7, variant });
    expect(Object.values(mix).filter((c) => c.on)).toHaveLength(1);
  });

  it.each(["none", "boh", undefined, 3])("turns %s into silence", (legacy) => {
    expect(migrateLegacyAmbientSound(legacy)).toEqual({ mix: defaultAmbientMix(), playing: false });
  });
});

describe("findActiveMix", () => {
  const base = () => {
    const mix = defaultAmbientMix();
    mix.rain = { on: true, volume: 0.6, variant: "rain-courtyard" };
    mix.fireplace = { on: true, volume: 0.3, variant: "fireplace-room" };
    return mix;
  };
  const evening = saved("Sera", {
    rain: { volume: 0.6, variant: "rain-courtyard" },
    fireplace: { volume: 0.3, variant: "fireplace-room" },
  });

  it("recognises the saved mix the channels match", () => {
    expect(findActiveMix(base(), [evening])).toBe(evening);
  });

  it("tolerates volume rounding", () => {
    const mix = base();
    mix.rain.volume = 0.604;
    expect(findActiveMix(mix, [evening])).toBe(evening);
  });

  it("is lost as soon as the mix is touched", () => {
    const louder = base();
    louder.rain.volume = 0.61;
    expect(findActiveMix(louder, [evening])).toBeNull();
    const more = base();
    more.waves.on = true;
    expect(findActiveMix(more, [evening])).toBeNull();
    const other = base();
    other.rain.variant = "rain-countryside";
    expect(findActiveMix(other, [evening])).toBeNull();
  });

  it("never matches an empty mix", () => {
    expect(findActiveMix(defaultAmbientMix(), [saved("Niente", {})])).toBeNull();
  });
});

describe("activeChannels and applySavedMix", () => {
  it("keeps only the channels that are on", () => {
    const mix = defaultAmbientMix();
    mix.waves = { on: true, volume: 0.2, variant: "waves-baltic" };
    expect(activeChannels(mix)).toEqual({ waves: { volume: 0.2, variant: "waves-baltic" } });
  });

  it("switches on the mix's channels and off the others, keeping their settings", () => {
    const mix = defaultAmbientMix();
    mix.cafe = { on: true, volume: 0.9, variant: "cafe-tokyo" };
    const out = applySavedMix(mix, saved("Pioggia", { rain: { volume: 0.4, variant: "rain-courtyard" } }));
    expect(out.rain).toEqual({ on: true, volume: 0.4, variant: "rain-courtyard" });
    expect(out.cafe).toEqual({ on: false, volume: 0.9, variant: "cafe-tokyo" });
  });
});

describe("mix names", () => {
  const list = [saved("Mix 1", {}, "1"), saved("Sera", {}, "2")];

  it("rejects empty, too long and duplicate names", () => {
    expect(validateMixName("", list)).toBe("empty");
    expect(validateMixName("   ", list)).toBe("empty");
    expect(validateMixName("x".repeat(MAX_MIX_NAME + 1), list)).toBe("tooLong");
    expect(validateMixName(" sera ", list)).toBe("duplicate");
    expect(validateMixName("Notte", list)).toBeNull();
  });

  it("lets a mix keep its own name when renamed", () => {
    expect(validateMixName("SERA", list, "2")).toBeNull();
    expect(validateMixName("Sera", list, "1")).toBe("duplicate");
  });

  it("suggests the first free numbered name", () => {
    expect(nextMixName(list, "Mix")).toBe("Mix 2");
    expect(nextMixName([], "Mix")).toBe("Mix 1");
  });
});
