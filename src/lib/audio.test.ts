import { describe, expect, it, vi } from "vitest";
import { nextTypingVoice, pickSampleIndex, resolveSoundpackBuffer, AudioExperienceManager } from "./audio";

/** Feeds a fixed sequence of "random" draws, then repeats the last one. */
function draws(...values: number[]): () => number {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)]!;
}

describe("pickSampleIndex", () => {
  it("returns the only sample when the pack has one", () => {
    expect(pickSampleIndex(1, -1, () => 0.99)).toBe(0);
  });

  it("never repeats the previous sample", () => {
    for (let last = 0; last < 6; last++) {
      for (let r = 0; r < 1; r += 0.03) {
        expect(pickSampleIndex(6, last, () => r)).not.toBe(last);
      }
    }
  });

  it("can reach every other sample in the pack", () => {
    const seen = new Set<number>();
    for (let r = 0; r < 1; r += 0.001) seen.add(pickSampleIndex(6, 2, () => r));
    expect([...seen].sort()).toEqual([0, 1, 3, 4, 5]);
  });
});

describe("nextTypingVoice", () => {
  it("reuses the same sample when the same key is struck again", () => {
    const voice = nextTypingVoice(6, "KeyA", { key: "KeyA", sampleIndex: 3 }, draws(0.5, 0.9));
    expect(voice.sampleIndex).toBe(3);
  });

  it("shifts the pitch by 5-10% on a repeated key, so it is never identical", () => {
    for (let r = 0; r <= 1; r += 0.05) {
      for (const sign of [0.1, 0.9]) {
        const { playbackRate } = nextTypingVoice(6, "KeyA", { key: "KeyA", sampleIndex: 0 }, draws(r, sign));
        const shift = Math.abs(playbackRate - 1);
        expect(shift).toBeGreaterThanOrEqual(0.05 - 1e-9);
        expect(shift).toBeLessThanOrEqual(0.10 + 1e-9);
      }
    }
  });

  it("shifts the pitch in both directions on a repeated key", () => {
    const up = nextTypingVoice(6, "KeyA", { key: "KeyA", sampleIndex: 0 }, draws(0.5, 0.9));
    const down = nextTypingVoice(6, "KeyA", { key: "KeyA", sampleIndex: 0 }, draws(0.5, 0.1));
    expect(up.playbackRate).toBeGreaterThan(1);
    expect(down.playbackRate).toBeLessThan(1);
  });

  it("moves to a different sample when a different key is struck", () => {
    for (let r = 0; r < 1; r += 0.05) {
      const voice = nextTypingVoice(6, "KeyB", { key: "KeyA", sampleIndex: 2 }, draws(r));
      expect(voice.sampleIndex).not.toBe(2);
    }
  });

  it("keeps the pitch within 5% when the key changes", () => {
    for (let r = 0; r <= 1; r += 0.05) {
      const { playbackRate } = nextTypingVoice(6, "KeyB", { key: "KeyA", sampleIndex: 2 }, draws(0.3, r));
      expect(Math.abs(playbackRate - 1)).toBeLessThanOrEqual(0.05 + 1e-9);
    }
  });

  it("may pick another sample when returning to an earlier key", () => {
    // A → B → A: the last strike is not a repeat, so rotation applies again.
    const seen = new Set<number>();
    for (let r = 0; r < 1; r += 0.01) {
      seen.add(nextTypingVoice(6, "KeyA", { key: "KeyB", sampleIndex: 1 }, draws(r)).sampleIndex);
    }
    expect(seen.size).toBeGreaterThan(1);
    expect(seen.has(1)).toBe(false);
  });

  it("treats an unknown key as a fresh strike", () => {
    const voice = nextTypingVoice(6, null, { key: "KeyA", sampleIndex: 4 }, draws(0.2));
    expect(voice.sampleIndex).not.toBe(4);
  });

  it("stays in range with no previous strike", () => {
    for (let r = 0; r < 1; r += 0.01) {
      const { sampleIndex } = nextTypingVoice(6, "KeyA", null, draws(r));
      expect(sampleIndex).toBeGreaterThanOrEqual(0);
      expect(sampleIndex).toBeLessThan(6);
    }
  });
});

describe("resolveSoundpackBuffer", () => {
  const fakeBuffer = (id: string) => ({ id } as unknown as AudioBuffer);
  const bufA = fakeBuffer("a");
  const bufSpace = fakeBuffer("space");
  const def1 = fakeBuffer("def1");
  const def2 = fakeBuffer("def2");

  const pack = {
    keyMap: new Map([
      ["a", bufA],
      ["space", bufSpace],
    ]),
    defaultBuffers: [def1, def2],
  };

  it("resolves exact key when mapped in soundpack", () => {
    // KeyA -> 'a'
    const resA = resolveSoundpackBuffer(pack, "KeyA", -1);
    expect(resA.buffer).toBe(bufA);
    expect(resA.isDefault).toBe(false);

    // Space -> 'space'
    const resSpace = resolveSoundpackBuffer(pack, "Space", -1);
    expect(resSpace.buffer).toBe(bufSpace);
    expect(resSpace.isDefault).toBe(false);
  });

  it("falls back to default buffers when key is unmapped or unknown", () => {
    const resUnknown = resolveSoundpackBuffer(pack, "KeyZ", -1, () => 0.0);
    expect(resUnknown.isDefault).toBe(true);
    expect(resUnknown.buffer).toBe(def1);
  });

  it("falls back to default buffers when code is null", () => {
    const resNull = resolveSoundpackBuffer(pack, null, -1, () => 0.99);
    expect(resNull.isDefault).toBe(true);
    expect(resNull.buffer).toBe(def2);
  });
});

describe("AudioExperienceManager", () => {
  it("initializes with none sound and unlocks AudioContext on gesture", async () => {
    const manager = new AudioExperienceManager();
    const resumeSpy = vi.fn().mockResolvedValue(undefined);

    // Mock AudioContext creation
    const originalAudioContext = window.AudioContext;
    (window as unknown as { AudioContext: unknown }).AudioContext = class {
      state = "suspended";
      resume = resumeSpy;
      createGain() {
        return { connect: vi.fn(), gain: { value: 1, setTargetAtTime: vi.fn() } };
      }
      createBuffer() {
        return {};
      }
      createBufferSource() {
        return { connect: vi.fn(), start: vi.fn(), playbackRate: { value: 1 } };
      }
      destination = {};
    };

    try {
      // Initially not unlocked
      expect(manager.isUnlocked()).toBe(false);

      // Attach gesture unlock
      const detach = manager.attachUserGestureUnlock();

      // Simulate a user gesture (pointerdown)
      window.dispatchEvent(new Event("pointerdown"));

      // Unlock should attempt to resume contexts if created
      manager.unlock();

      detach();
    } finally {
      (window as unknown as { AudioContext: unknown }).AudioContext = originalAudioContext;
    }
  });

  it("handles suspended context by awaiting resume before playing", async () => {
    const manager = new AudioExperienceManager();
    const startSpy = vi.fn();
    let contextState = "suspended";
    const resumeSpy = vi.fn().mockImplementation(async () => {
      contextState = "running";
    });

    const originalAudioContext = window.AudioContext;
    (window as unknown as { AudioContext: unknown }).AudioContext = class {
      get state() {
        return contextState;
      }
      resume = resumeSpy;
      createGain() {
        return { connect: vi.fn(), gain: { value: 1, setTargetAtTime: vi.fn() } };
      }
      createBuffer() {
        return {};
      }
      createBufferSource() {
        return { connect: vi.fn(), start: startSpy, playbackRate: { value: 1 } };
      }
      destination = {};
    };

    try {
      // Manually populate active soundpack to simulate pre-loaded state
      (manager as unknown as {
        typingAudioContext: unknown;
        activeSoundpack: unknown;
      }).typingAudioContext = new (window.AudioContext as unknown as new () => AudioContext)();

      (manager as unknown as {
        activeSoundpack: unknown;
      }).activeSoundpack = {
        keyMap: new Map([["Space", {} as AudioBuffer]]),
        defaultBuffers: [{} as AudioBuffer],
      };

      manager.playTyping("Space");
      expect(resumeSpy).toHaveBeenCalledTimes(1);

      // Wait for the async resume promise to resolve
      await Promise.resolve();

      expect(startSpy).toHaveBeenCalledTimes(1);
    } finally {
      (window as unknown as { AudioContext: unknown }).AudioContext = originalAudioContext;
    }
  });
});


describe("AudioExperienceManager pack cache", () => {
  /** A fake Web Audio and fetch that count what is downloaded. */
  function setup() {
    const fetched: string[] = [];
    const originalFetch = globalThis.fetch;
    const originalAudioContext = window.AudioContext;
    globalThis.fetch = vi.fn(async (url: string) => {
      fetched.push(url);
      return {
        json: async () => ({ id: "x", name: "x", keys: { a: "1.wav" }, default: ["2.wav"] }),
        arrayBuffer: async () => new ArrayBuffer(8),
      };
    }) as unknown as typeof fetch;
    (window as unknown as { AudioContext: unknown }).AudioContext = class {
      state = "running";
      sampleRate = 48000;
      decodeAudioData = async () => ({}) as AudioBuffer;
    };
    const restore = () => {
      globalThis.fetch = originalFetch;
      (window as unknown as { AudioContext: unknown }).AudioContext = originalAudioContext;
    };
    return { fetched, restore };
  }

  it("keeps every pack it has decoded, so switching back is instant", async () => {
    const { fetched, restore } = setup();
    try {
      const manager = new AudioExperienceManager();
      await manager.loadTypingSound("cherry-mx-brown");
      const afterBrown = fetched.length;
      await manager.loadTypingSound("topre");
      const afterTopre = fetched.length;
      await manager.loadTypingSound("cherry-mx-brown");
      await manager.loadTypingSound("topre");
      expect(fetched.length).toBe(afterTopre);
      expect(afterBrown).toBeGreaterThan(0);
      expect(manager.getDebugState().currentSoundType).toBe("topre");
      expect(manager.getDebugState().hasActiveSoundpack).toBe(true);
    } finally {
      restore();
    }
  });

  it("preloads every pack, and the last choice wins a race", async () => {
    const { fetched, restore } = setup();
    try {
      const manager = new AudioExperienceManager();
      await manager.preloadTypingSounds();
      const preloaded = fetched.length;
      expect(fetched.some((u) => u.includes("cherry-mx-black"))).toBe(true);
      expect(fetched.some((u) => u.includes("topre"))).toBe(true);
      expect(fetched.some((u) => u.includes("cherry-mx-brown"))).toBe(true);

      const first = manager.loadTypingSound("cherrymx");
      const second = manager.loadTypingSound("cherry-mx-brown");
      await Promise.all([first, second]);
      expect(fetched.length).toBe(preloaded);
      expect(manager.getDebugState().currentSoundType).toBe("cherry-mx-brown");
    } finally {
      restore();
    }
  });
});
