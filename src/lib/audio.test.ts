import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_TOUCH, pickSampleIndex, resolveSoundpackBuffer, typingTouch, AudioExperienceManager } from "./audio";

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

describe("typingTouch", () => {
  const constant = (r: number) => () => r;

  it("keeps the pitch within a few cents, never the 5-10% of a tape-speed wobble", () => {
    for (const r of [0, 0.25, 0.5, 0.75, 0.999]) {
      const { playbackRate } = typingTouch("KeyA", 1000, { key: "KeyA", at: 900 }, DEFAULT_TOUCH, constant(r));
      expect(Math.abs(1200 * Math.log2(playbackRate))).toBeLessThanOrEqual(DEFAULT_TOUCH.pitchCents + 1e-9);
    }
  });

  it("makes a harder strike louder and brighter together", () => {
    const soft = typingTouch("KeyA", 1000, { key: "KeyB", at: 950 }, DEFAULT_TOUCH, constant(0));
    const hard = typingTouch("KeyA", 5000, { key: "KeyB", at: 1000 }, DEFAULT_TOUCH, constant(0.999));
    expect(hard.intensity).toBeGreaterThan(soft.intensity);
    expect(hard.gain).toBeGreaterThan(soft.gain);
    expect(hard.cutoffHz).toBeGreaterThan(soft.cutoffHz);
  });

  it("strikes lighter in a fast run than after a pause", () => {
    const fast = typingTouch("KeyA", 1080, { key: "KeyB", at: 1000 }, DEFAULT_TOUCH, constant(0.5));
    const paused = typingTouch("KeyA", 3000, { key: "KeyB", at: 1000 }, DEFAULT_TOUCH, constant(0.5));
    expect(fast.intensity).toBeLessThan(paused.intensity);
  });

  it("softens the second strike of a double letter", () => {
    const double = typingTouch("KeyL", 1200, { key: "KeyL", at: 1000 }, DEFAULT_TOUCH, constant(0.5));
    const other = typingTouch("KeyL", 1200, { key: "KeyA", at: 1000 }, DEFAULT_TOUCH, constant(0.5));
    expect(double.intensity).toBeLessThan(other.intensity);
  });

  it("hits Space, Enter and Backspace a little harder", () => {
    for (const key of ["Space", "Enter", "Backspace"]) {
      const firm = typingTouch(key, 1300, { key: "KeyA", at: 1000 }, DEFAULT_TOUCH, constant(0.5));
      const letter = typingTouch("KeyB", 1300, { key: "KeyA", at: 1000 }, DEFAULT_TOUCH, constant(0.5));
      expect(firm.intensity).toBeGreaterThan(letter.intensity);
    }
  });

  it("stays within its ranges whatever the dice say", () => {
    for (const r of [0, 0.5, 0.999]) {
      for (const previous of [null, { key: "KeyA", at: 999 }, { key: "KeyB", at: 0 }]) {
        const t = typingTouch("Space", 1000, previous, DEFAULT_TOUCH, constant(r));
        expect(t.intensity).toBeGreaterThanOrEqual(0);
        expect(t.intensity).toBeLessThanOrEqual(1);
        const db = 20 * Math.log10(t.gain);
        expect(db).toBeGreaterThanOrEqual(-DEFAULT_TOUCH.gainRangeDb);
        expect(db).toBeLessThanOrEqual(DEFAULT_TOUCH.gainRangeDb);
        expect(t.cutoffHz).toBeGreaterThanOrEqual(DEFAULT_TOUCH.softCutoffHz - 1e-6);
        expect(t.cutoffHz).toBeLessThanOrEqual(20000 + 1e-6);
      }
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


/** A pack of two keys, with releases for one of them and for the default key. */
const PACK = {
  id: "x", name: "x",
  keys: { a: "30.wav", space: "57.wav" }, default: ["20.wav"],
  keysUp: { a: "30-up.wav" }, defaultUp: ["20-up.wav"],
};

/**
 * A fake fetch serving `manifest` and files that decode to their own names,
 * and a fake Web Audio that records the contexts it opens and what they play.
 */
function stubAudio(manifest: object = PACK) {
  const fetched: string[] = [];
  const played: { buffer: string; rate: number; gain: number }[] = [];
  const created: { closed: boolean }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    fetched.push(url);
    return { json: async () => manifest, arrayBuffer: async () => url.slice(url.lastIndexOf("/") + 1) };
  }));
  vi.stubGlobal("AudioContext", class {
    state = "running";
    sampleRate = 48000;
    destination = {};
    closed = false;
    constructor() { created.push(this); }
    decodeAudioData = async (name: string) => ({ name });
    close() { this.closed = true; return Promise.resolve(); }
    createGain() { return { connect: vi.fn(), gain: { value: 1 } }; }
    createBiquadFilter() { return { connect: vi.fn(), frequency: { value: 0 }, Q: { value: 0 }, type: "" }; }
    createBufferSource() {
      let gain = -1;
      const source = {
        buffer: null as { name: string } | null,
        playbackRate: { value: 1 },
        connect: (node: { gain?: { value: number } }) => { if (node.gain) gain = node.gain.value; },
        start: () => played.push({ buffer: source.buffer!.name, rate: source.playbackRate.value, gain }),
      };
      return source;
    }
  });
  return { fetched, played, created };
}

describe("AudioExperienceManager with recorded packs", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("keeps every pack it has decoded, so switching back is instant", async () => {
    const { fetched } = stubAudio();
    const manager = new AudioExperienceManager();
    await manager.loadTypingSound("cherry-mx-brown");
    const afterBrown = fetched.length;
    await manager.loadTypingSound("cherrymx");
    const afterBlack = fetched.length;
    await manager.loadTypingSound("cherry-mx-brown");
    await manager.loadTypingSound("cherrymx");
    expect(fetched.length).toBe(afterBlack);
    expect(afterBrown).toBeGreaterThan(0);
    expect(manager.getDebugState().currentSoundType).toBe("cherrymx");
    expect(manager.getDebugState().hasActiveSoundpack).toBe(true);
  });

  it("preloads every pack, and the last choice wins a race", async () => {
    const { fetched } = stubAudio();
    const manager = new AudioExperienceManager();
    await manager.preloadTypingSounds();
    const preloaded = fetched.length;
    expect(fetched.some((u) => u.includes("cherry-mx-black"))).toBe(true);
    expect(fetched.some((u) => u.includes("cherry-mx-brown"))).toBe(true);

    const first = manager.loadTypingSound("cherrymx");
    const second = manager.loadTypingSound("cherry-mx-brown");
    await Promise.all([first, second]);
    expect(fetched.length).toBe(preloaded);
    expect(manager.getDebugState().currentSoundType).toBe("cherry-mx-brown");
  });

  it("plays a key's own release once, when it comes up, at the pitch and level of its press", async () => {
    const { played } = stubAudio();
    const manager = new AudioExperienceManager();
    await manager.loadTypingSound("cherrymx");
    manager.playTyping("KeyA");
    manager.releaseTyping("KeyA");
    manager.releaseTyping("KeyA");
    expect(played.map((p) => p.buffer)).toEqual(["30.wav", "30-up.wav"]);
    expect(played[1]!.rate).toBe(played[0]!.rate);
    expect(played[1]!.gain).toBe(played[0]!.gain);
  });

  it("plays no release for a key whose press did not sound", async () => {
    const { played } = stubAudio();
    const manager = new AudioExperienceManager();
    await manager.loadTypingSound("cherrymx");
    manager.releaseTyping("KeyA");
    expect(played).toEqual([]);
  });

  it("lends a key without a release one of the default keys'", async () => {
    const { played } = stubAudio();
    const manager = new AudioExperienceManager();
    await manager.loadTypingSound("cherrymx");
    manager.playTyping("Space");
    manager.releaseTyping("Space");
    expect(played.map((p) => p.buffer)).toEqual(["57.wav", "20-up.wav"]);
  });

  it("stays silent on keyup with a pack that has no releases", async () => {
    const { played } = stubAudio({ id: "x", name: "x", keys: { a: "30.wav" }, default: ["20.wav"] });
    const manager = new AudioExperienceManager();
    await manager.loadTypingSound("cherrymx");
    manager.playTyping("KeyA");
    manager.releaseTyping("KeyA");
    expect(played.map((p) => p.buffer)).toEqual(["30.wav"]);
  });

  it("strikes a key without a keyboard: the press, then its release a moment later", async () => {
    const { played } = stubAudio();
    const manager = new AudioExperienceManager();
    await manager.loadTypingSound("cherrymx");
    vi.useFakeTimers();
    manager.strikeTyping(null); // a character with no key of its own: the default key
    expect(played.map((p) => p.buffer)).toEqual(["20.wav"]);
    vi.advanceTimersByTime(200);
    expect(played.map((p) => p.buffer)).toEqual(["20.wav", "20-up.wav"]);
  });

  it("moves typing sounds to a new context when the output device changes", async () => {
    const { fetched, created } = stubAudio();
    const manager = new AudioExperienceManager();
    manager.resetOutput(); // nothing yet: no context is opened for nothing
    expect(created).toHaveLength(0);
    await manager.loadTypingSound("cherrymx");
    const fetches = fetched.length;
    manager.resetOutput();
    expect(created).toHaveLength(2);
    expect(created[0]!.closed).toBe(true);
    expect(manager.getDebugState().hasActiveSoundpack).toBe(true);
    await manager.loadTypingSound("cherrymx");
    expect(fetched.length).toBe(fetches);
  });
});

describe("AudioExperienceManager without Web Audio", () => {
  it("preloads without rejecting when the engine has no AudioContext", async () => {
    const win = window as unknown as { AudioContext?: unknown; webkitAudioContext?: unknown };
    const original = { AudioContext: win.AudioContext, webkit: win.webkitAudioContext };
    win.AudioContext = undefined;
    win.webkitAudioContext = undefined;
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await expect(new AudioExperienceManager().preloadTypingSounds()).resolves.toBeUndefined();
      expect(log).toHaveBeenCalled();
    } finally {
      win.AudioContext = original.AudioContext;
      win.webkitAudioContext = original.webkit;
      log.mockRestore();
    }
  });
});
