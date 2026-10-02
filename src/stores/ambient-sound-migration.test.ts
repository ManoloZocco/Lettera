import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({ Channel: class {}, invoke: vi.fn() }));

import { defaultAmbientMix, MAX_SAVED_MIXES } from "@/lib/ambient-mix";
import { useAppStore, type AppSettings } from "./app-store";

const load = (s: Record<string, unknown>) => useAppStore.getState().loadSettings(s as Partial<AppSettings>);
const settings = () => useAppStore.getState().settings;

beforeEach(() => {
  load({ ambientMix: defaultAmbientMix(), ambientPlaying: false, ambientMixes: [] });
});

describe("ambient settings from before the mixer", () => {
  it.each([
    ["rain", "rain", "rain-countryside"],
    ["forest", "stream", "stream-forest"],
    ["whitenoise", "noise", "whitenoise"],
    ["waves-baltic", "waves", "waves-baltic"],
  ] as const)("turn %s into a playing channel", (legacy, channel, variant) => {
    load({ ambientSound: legacy });
    expect(settings().ambientMix[channel]).toEqual({ on: true, volume: 0.7, variant });
    expect(settings().ambientPlaying).toBe(true);
    expect(settings()).not.toHaveProperty("ambientSound");
  });

  it("turn no sound into a silent, paused mix", () => {
    load({ ambientSound: "none" });
    expect(settings().ambientMix).toEqual(defaultAmbientMix());
    expect(settings().ambientPlaying).toBe(false);
  });

  it("leave a file that already has a mix alone, dropping the old field", () => {
    const mix = defaultAmbientMix();
    mix.cafe = { on: true, volume: 0.4, variant: "cafe-tokyo" };
    load({ ambientMix: mix, ambientSound: "rain", ambientPlaying: false });
    expect(settings().ambientMix.cafe.on).toBe(true);
    expect(settings().ambientMix.rain.on).toBe(false);
    expect(settings().ambientPlaying).toBe(false);
    expect(settings()).not.toHaveProperty("ambientSound");
  });

  it("are migrated when they arrive from the settings window too", () => {
    useAppStore.getState().syncSettings({ ambientSound: "forest" } as Partial<AppSettings>);
    expect(settings().ambientMix.stream).toEqual({ on: true, volume: 0.7, variant: "stream-forest" });
  });

  it("normalize a damaged mix and saved mixes", () => {
    load({
      ambientMix: { rain: { on: true, volume: 9, variant: "cafe-tokyo" } },
      ambientMixes: [{ id: "x", name: "", channels: {} }, { id: "y", name: "Ok", channels: { noise: { volume: 0.2, variant: "pinknoise" } } }],
    });
    expect(settings().ambientMix.rain).toEqual({ on: true, volume: 1, variant: "rain-countryside" });
    expect(settings().ambientMixes.map((m) => m.name)).toEqual(["Ok"]);
  });
});

describe("saved mixes", () => {
  const turnOn = () => {
    useAppStore.getState().setAmbientChannel("rain", { on: true, volume: 0.6 });
    useAppStore.getState().setAmbientChannel("fireplace", { on: true, volume: 0.3, variant: "fireplace-crackle" });
  };

  it("save the channels that are on", () => {
    turnOn();
    expect(useAppStore.getState().saveAmbientMix("  Sera  ")).toBeNull();
    const [mix] = settings().ambientMixes;
    expect(mix!.name).toBe("Sera");
    expect(mix!.channels).toEqual({
      rain: { volume: 0.6, variant: "rain-countryside" },
      fireplace: { volume: 0.3, variant: "fireplace-crackle" },
    });
  });

  it("refuse to save nothing, a duplicate name, or past the limit", () => {
    expect(useAppStore.getState().saveAmbientMix("Vuoto")).toBe("nothingOn");
    turnOn();
    useAppStore.getState().saveAmbientMix("Sera");
    expect(useAppStore.getState().saveAmbientMix("sera")).toBe("duplicate");
    for (let i = 2; i <= MAX_SAVED_MIXES; i++) useAppStore.getState().saveAmbientMix(`Mix ${i}`);
    expect(settings().ambientMixes).toHaveLength(MAX_SAVED_MIXES);
    expect(useAppStore.getState().saveAmbientMix("Uno di troppo")).toBe("limit");
  });

  it("recall a mix: its channels on, the others off, and playing", () => {
    turnOn();
    useAppStore.getState().saveAmbientMix("Sera");
    useAppStore.getState().setAmbientChannel("rain", { on: false });
    useAppStore.getState().setAmbientChannel("waves", { on: true });
    const id = settings().ambientMixes[0]!.id;
    useAppStore.getState().applyAmbientMix(id);
    expect(settings().ambientMix.rain.on).toBe(true);
    expect(settings().ambientMix.waves.on).toBe(false);
    expect(settings().ambientPlaying).toBe(true);
  });

  it("rename, refusing another mix's name", () => {
    turnOn();
    useAppStore.getState().saveAmbientMix("Sera");
    useAppStore.getState().saveAmbientMix("Notte");
    const [sera, notte] = settings().ambientMixes;
    expect(useAppStore.getState().renameAmbientMix(sera!.id, "NOTTE")).toBe("duplicate");
    expect(useAppStore.getState().renameAmbientMix(notte!.id, "notte")).toBeNull();
    expect(useAppStore.getState().renameAmbientMix(sera!.id, "Tramonto")).toBeNull();
    expect(settings().ambientMixes.map((m) => m.name)).toEqual(["Tramonto", "notte"]);
  });

  it("delete, and undo the delete in the same place", () => {
    turnOn();
    for (const n of ["A", "B", "C"]) useAppStore.getState().saveAmbientMix(n);
    const b = settings().ambientMixes[1]!;
    const removed = useAppStore.getState().deleteAmbientMix(b.id)!;
    expect(removed).toEqual({ mix: b, index: 1 });
    expect(settings().ambientMixes.map((m) => m.name)).toEqual(["A", "C"]);
    useAppStore.getState().restoreAmbientMix(removed.mix, removed.index);
    expect(settings().ambientMixes.map((m) => m.name)).toEqual(["A", "B", "C"]);
  });

  it("toggle playback", () => {
    useAppStore.getState().toggleAmbientPlaying();
    expect(settings().ambientPlaying).toBe(true);
    useAppStore.getState().toggleAmbientPlaying();
    expect(settings().ambientPlaying).toBe(false);
  });
});
