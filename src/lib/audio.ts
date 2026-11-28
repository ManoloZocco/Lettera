import { mapCodeToKey } from "./audio-mapping";
import { createAudioContext } from "./audio-context";
export type SoundType = "cherrymx" | "cherry-mx-brown" | "none";

export interface SoundpackManifest {
  id: string;
  name: string;
  brand?: string;
  author?: string;
  keys: Record<string, string>;
  default: string[];
  /** The release click of each key, played when it comes up; a key without one borrows from `defaultUp`. */
  keysUp?: Record<string, string>;
  defaultUp?: string[];
}

export interface SoundpackBuffers {
  keyMap: Map<string, AudioBuffer>;
  defaultBuffers: AudioBuffer[];
  /** The release clicks, if the pack has them. */
  release?: SoundpackBuffers;
}

export interface ResolvedBuffer {
  buffer: AudioBuffer;
  isDefault: boolean;
  sampleIndex: number;
}

/**
 * Resolves the appropriate AudioBuffer for a keystroke event.
 * If the physical key maps to a sample in the soundpack, it returns it directly.
 * Otherwise, falls back to the round-robin default buffer pool.
 */
export function resolveSoundpackBuffer(
  pack: SoundpackBuffers,
  code: string | null,
  lastDefaultIndex: number,
  random: () => number = Math.random,
): ResolvedBuffer {
  const keyName = mapCodeToKey(code);
  if (keyName && pack.keyMap.has(keyName)) {
    return {
      buffer: pack.keyMap.get(keyName)!,
      isDefault: false,
      sampleIndex: -1,
    };
  }

  if (pack.defaultBuffers.length === 0) {
    if (pack.keyMap.size > 0) {
      const firstBuf = pack.keyMap.values().next().value!;
      return { buffer: firstBuf, isDefault: true, sampleIndex: 0 };
    }
    throw new Error("No sound buffers available in soundpack");
  }

  const idx = pickSampleIndex(pack.defaultBuffers.length, lastDefaultIndex, random);
  return {
    buffer: pack.defaultBuffers[idx]!,
    isDefault: true,
    sampleIndex: idx,
  };
}

/**
 * Typing sounds are real recordings shipped as assets. Ambient sounds have
 * their own engine: see ambient-engine.ts.
 */

/**
 * `public/sounds/`, from wherever the app is served: "/" in the app, and the
 * demo's own folder in the build the website shows (`base: "./"`).
 */
const SOUNDS = `${import.meta.env.BASE_URL}sounds`;

/** Recorded packs with manifest.json under `public/sounds/`. */
const MANIFEST_PACKS: Record<Exclude<SoundType, "none">, string> = {
  cherrymx: `${SOUNDS}/cherry-mx-black/manifest.json`,
  "cherry-mx-brown": `${SOUNDS}/cherry-mx-brown/manifest.json`,
};

/**
 * Picks the next sample from a pack, never the one just played: a real
 * keyboard never sounds exactly the same twice in a row, and a repeat is the
 * cue that gives a sampled sound away.
 */
export function pickSampleIndex(count: number, last: number, random: () => number = Math.random): number {
  if (count <= 1) return 0;
  if (last < 0 || last >= count) return Math.min(count - 1, Math.floor(random() * count));
  const i = Math.min(count - 2, Math.floor(random() * (count - 1)));
  return i >= last ? i + 1 : i;
}

/** The keystroke before this one: which key, when (ms), which default sample. */
export interface TypingStrike {
  key: string | null;
  at: number;
  sampleIndex?: number;
}

/**
 * How much a keystroke varies. A real switch struck twice keeps its pitch:
 * what changes is how hard it is hit, and a harder hit is louder and brighter
 * at once. So the pitch only drifts by a few cents, and an "intensity" moves
 * the level and a low-pass filter together (what samplers call velocity).
 */
export interface TouchParams {
  /** Largest pitch drift either way, in cents (100 = a semitone). */
  pitchCents: number;
  /** Level from the softest to the hardest strike, in dB, around the pack's own level. */
  gainRangeDb: number;
  /** Low-pass cutoff of the softest strike; the hardest is left open. */
  softCutoffHz: number;
}

export const DEFAULT_TOUCH: TouchParams = { pitchCents: 8, gainRangeDb: 3, softCutoffHz: 4500 };

/** Thumbs and little fingers come down harder on these. */
const FIRM_KEYS = new Set(["Space", "Enter", "NumpadEnter", "Backspace", "Tab"]);
const OPEN_CUTOFF_HZ = 20000;

export interface TypingTouch {
  /** 0 the lightest strike, 1 the hardest. */
  intensity: number;
  playbackRate: number;
  gain: number;
  cutoffHz: number;
}

/**
 * The touch of one keystroke. Chance sets most of it; the rhythm the rest: a
 * fast run is typed lighter, a strike after a pause harder, the second key of
 * a double letter softer, and the big keys a little firmer.
 */
export function typingTouch(
  key: string | null,
  now: number,
  previous: Pick<TypingStrike, "key" | "at"> | null,
  params: TouchParams = DEFAULT_TOUCH,
  random: () => number = Math.random,
): TypingTouch {
  const sinceLast = previous ? now - previous.at : Infinity;
  let intensity = 0.35 + random() * 0.5;
  if (sinceLast < 110) intensity -= 0.12;
  else if (sinceLast > 700) intensity += 0.1;
  if (previous && key !== null && previous.key === key && sinceLast < 250) intensity -= 0.08;
  if (key !== null && FIRM_KEYS.has(key)) intensity += 0.12;
  intensity = Math.min(1, Math.max(0, intensity));

  const cents = (random() * 2 - 1) * params.pitchCents;
  // 0.7 is about the average intensity: there the pack plays at its own level.
  const db = Math.min(params.gainRangeDb, Math.max(-params.gainRangeDb, params.gainRangeDb * (intensity - 0.7)));
  return {
    intensity,
    playbackRate: 2 ** (cents / 1200),
    gain: 10 ** (db / 20),
    cutoffHz: params.softCutoffHz * (OPEN_CUTOFF_HZ / params.softCutoffHz) ** intensity,
  };
}

// ── Manager ──────────────────────────────────────────────

/** Every typing sound that has samples. */
export const TYPING_SOUNDS = Object.keys(MANIFEST_PACKS) as Exclude<SoundType, "none">[];

/** How long a keystroke played without a keyboard holds the key down: about a typist's. */
const KEY_HOLD_MS = 90;

/** Fetches and decodes the samples of one pack. */
async function decodePack(ctx: AudioContext, type: Exclude<SoundType, "none">): Promise<SoundpackBuffers> {
  const manifestUrl = MANIFEST_PACKS[type];
  const baseDir = manifestUrl.substring(0, manifestUrl.lastIndexOf("/"));
  const manifest: SoundpackManifest = await (await fetch(manifestUrl)).json();
  const keysUp = manifest.keysUp ?? {};
  const defaultUp = manifest.defaultUp ?? [];

  // Each file once, even when several keys share it, decoded in parallel.
  const wavs = new Set([...Object.values(manifest.keys), ...manifest.default, ...Object.values(keysUp), ...defaultUp]);
  const buffers = new Map<string, AudioBuffer>();
  await Promise.all(
    Array.from(wavs).map(async (wav) => {
      const response = await fetch(`${baseDir}/${wav}`);
      buffers.set(wav, await ctx.decodeAudioData(await response.arrayBuffer()));
    }),
  );

  const toBuffers = (keys: Record<string, string>, defaults: string[]): SoundpackBuffers => ({
    keyMap: new Map(Object.entries(keys).map(([key, wav]) => [key, buffers.get(wav)!])),
    defaultBuffers: defaults.map((wav) => buffers.get(wav)!),
  });
  const pack = toBuffers(manifest.keys, manifest.default);
  const release = toBuffers(keysUp, defaultUp);
  return release.keyMap.size || release.defaultBuffers.length ? { ...pack, release } : pack;
}

class AudioExperienceManager {
  private typingAudioContext: AudioContext | null = null;
  private activeSoundpack: SoundpackBuffers | null = null;
  private currentSoundType: SoundType = "none";
  /**
   * Every pack decoded so far. A per-key pack is about 170 files, presses and
   * releases, and takes a moment to fetch and decode; a sound chosen in Settings has
   * to play at once, so each pack is decoded once per session (a few MB in all).
   */
  private packs = new Map<Exclude<SoundType, "none">, Promise<SoundpackBuffers | null>>();
  private lastStrike: TypingStrike | null = null;
  /** The touch of each key whose press sounded and whose release has not: the release keeps it. */
  private held = new Map<string, TypingTouch>();

  private typingVolume = 0.5;

  private initTypingContext() {
    if (!this.typingAudioContext) {
      this.typingAudioContext = createAudioContext();
    }
  }

  unlock(): void {
    if (this.typingAudioContext && this.typingAudioContext.state === "suspended") {
      void this.typingAudioContext.resume().catch(() => {});
    }
  }

  isUnlocked(): boolean {
    return this.typingAudioContext ? this.typingAudioContext.state === "running" : false;
  }

  attachUserGestureUnlock(): () => void {
    if (typeof window === "undefined") return () => {};

    const events = ["pointerdown", "keydown", "click", "touchstart"] as const;
    const onGesture = () => {
      this.unlock();
      if (this.isUnlocked()) {
        events.forEach((ev) => window.removeEventListener(ev, onGesture, true));
      }
    };

    events.forEach((ev) => window.addEventListener(ev, onGesture, true));
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, onGesture, true));
    };
  }

  async loadTypingSound(type: SoundType): Promise<void> {
    if (type !== this.currentSoundType) this.lastStrike = null;
    this.currentSoundType = type;
    if (type === "none") {
      this.activeSoundpack = null;
      return;
    }
    const pack = await this.loadPack(type);
    // Another sound may have been chosen while this one was decoding.
    if (this.currentSoundType !== type) return;
    this.activeSoundpack = pack;
    if (!pack) this.currentSoundType = "none";
  }

  /** Decodes every pack ahead of time, for the Settings that preview them. */
  async preloadTypingSounds(): Promise<void> {
    await Promise.all(TYPING_SOUNDS.map((type) => this.loadPack(type)));
  }

  /**
   * Decodes one pack on the typing context. Creating the context can fail too
   * (no Web Audio in the engine): that is a rejection like a failed decode, so
   * loadPack's handler sees it, instead of a throw escaping to the caller.
   */
  private decodeWithContext(type: Exclude<SoundType, "none">): Promise<SoundpackBuffers> {
    try {
      this.initTypingContext();
      return decodePack(this.typingAudioContext!, type);
    } catch (err) {
      return Promise.reject(err);
    }
  }

  private loadPack(type: Exclude<SoundType, "none">): Promise<SoundpackBuffers | null> {
    let pack = this.packs.get(type);
    if (!pack) {
      pack = this.decodeWithContext(type).catch((err) => {
        console.error("Failed to load typing samples:", err);
        this.packs.delete(type); // the next choice of this sound tries again
        return null;
      });
      this.packs.set(type, pack);
    }
    return pack;
  }

  private triggerTypingSound(resolved: ResolvedBuffer, touch: TypingTouch) {
    const ctx = this.typingAudioContext;
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume().then(() => this.startTypingSound(ctx, resolved, touch)).catch(() => {});
      return;
    }
    this.startTypingSound(ctx, resolved, touch);
  }

  private startTypingSound(ctx: AudioContext, resolved: ResolvedBuffer, touch: TypingTouch) {
    const source = ctx.createBufferSource();
    source.buffer = resolved.buffer;
    source.playbackRate.value = touch.playbackRate;

    const gain = ctx.createGain();
    gain.gain.value = this.typingVolume * touch.gain;
    gain.connect(ctx.destination);

    // A softer strike is darker. A gentle slope (Q 0.5) only takes off the
    // top, and a strike hard enough to leave it open skips the filter.
    if (touch.cutoffHz < OPEN_CUTOFF_HZ - 1 && touch.cutoffHz < ctx.sampleRate / 2) {
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = touch.cutoffHz;
      filter.Q.value = 0.5;
      source.connect(filter);
      filter.connect(gain);
    } else {
      source.connect(gain);
    }
    source.start(0);
  }

  /**
   * The press of a key. `key` is the physical key that caused the keystroke
   * (`KeyboardEvent.code`). Returns the touch it was struck with, if it sounded.
   */
  playTyping(key: string | null = null): TypingTouch | undefined {
    if (!this.activeSoundpack || !this.typingAudioContext) return;
    const { keyMap, defaultBuffers } = this.activeSoundpack;
    if (keyMap.size === 0 && defaultBuffers.length === 0) return;

    const lastIdx = this.lastStrike?.sampleIndex ?? -1;
    const resolved = resolveSoundpackBuffer(this.activeSoundpack, key, lastIdx);
    const now = performance.now();
    const touch = typingTouch(key, now, this.lastStrike);
    this.lastStrike = { key, at: now, sampleIndex: resolved.sampleIndex };
    if (key !== null) this.held.set(key, touch);
    this.triggerTypingSound(resolved, touch);
    return touch;
  }

  /**
   * The key coming up: its release click, once, if its press sounded. It is
   * struck as hard as the press was (a key hit harder springs back harder)
   * and at the same pitch.
   */
  releaseTyping(key: string) {
    const touch = this.held.get(key);
    if (!touch) return;
    this.held.delete(key);
    this.playRelease(key, touch);
  }

  /** A keystroke without a keyboard, for the previews and the demo: the press, and its release a moment later. */
  strikeTyping(key: string | null) {
    const touch = this.playTyping(key);
    if (touch) setTimeout(() => this.playRelease(key, touch), KEY_HOLD_MS);
  }

  private playRelease(key: string | null, touch: TypingTouch) {
    const release = this.activeSoundpack?.release;
    if (release) this.triggerTypingSound(resolveSoundpackBuffer(release, key, -1), touch);
  }

  /**
   * Moves typing sounds to a new context, on the output device in use now: a
   * context stays on the device it was created on. The decoded packs are kept.
   */
  resetOutput(): void {
    const old = this.typingAudioContext;
    if (!old) return;
    this.typingAudioContext = createAudioContext();
    void old.close().catch(() => {});
  }

  setTypingVolume(v: number) {
    this.typingVolume = v;
  }

  getDebugState() {
    return {
      hasTypingContext: !!this.typingAudioContext,
      typingContextState: this.typingAudioContext?.state ?? null,
      // A context at the device's own rate can be "running" and silent: see audio-context.ts.
      typingContextSampleRate: this.typingAudioContext?.sampleRate ?? null,
      // What the engine itself reports as delay to the speakers, in seconds.
      typingContextLatency: this.typingAudioContext
        ? {
            base: this.typingAudioContext.baseLatency ?? null,
            output: (this.typingAudioContext as AudioContext & { outputLatency?: number }).outputLatency ?? null,
          }
        : null,
      hasActiveSoundpack: !!this.activeSoundpack,
      currentSoundType: this.currentSoundType,
      keyMapSize: this.activeSoundpack?.keyMap.size ?? 0,
      defaultBuffersCount: this.activeSoundpack?.defaultBuffers.length ?? 0,
      typingVolume: this.typingVolume,
    };
  }
}

export { AudioExperienceManager };
export const audioManager = new AudioExperienceManager();

