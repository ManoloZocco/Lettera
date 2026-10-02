import { mapCodeToKey } from "./audio-mapping";
import {
  AmbientNotDownloadedError,
  downloadAmbient,
  isRecordedAmbient,
  loadAmbientSamples,
  type AmbientSamples,
  type AmbientType,
  type NoiseId,
  type RecordedAmbientId,
} from "./ambient-sounds";

export type SoundType = "cherrymx" | "topre" | "cherry-mx-brown" | "none";
export type { AmbientType } from "./ambient-sounds";

export interface SoundpackManifest {
  id: string;
  name: string;
  brand?: string;
  author?: string;
  keys: Record<string, string>;
  default: string[];
}

export interface SoundpackBuffers {
  keyMap: Map<string, AudioBuffer>;
  defaultBuffers: AudioBuffer[];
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
 * Typing sounds are real recordings shipped as assets. Ambient sounds are
 * either noises synthesized here as seamless loops, or recorded loops the
 * Rust side downloads on first use and decodes (see ambient-sounds.ts).
 */

/** Recorded packs with manifest.json under `public/sounds/`. */
const MANIFEST_PACKS: Record<string, string> = {
  "cherry-mx-brown": "/sounds/cherry-mx-brown/manifest.json",
};

/** Legacy recorded packs as flat WAV arrays under `public/`. */
const SAMPLE_PACKS: Record<"cherrymx" | "topre", readonly string[]> = {
  cherrymx: [1, 2, 3, 4, 5, 6].map((i) => `/sounds/cherry-mx-black/key-${i}.wav`),
  topre: [1, 2, 3, 4, 5, 6].map((i) => `/sounds/topre-purple-hybrid/key-${i}.wav`),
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

/** Which sample was played for which key, so a repeat can be recognised. */
export interface TypingStrike {
  key: string | null;
  sampleIndex: number;
}

export interface TypingVoice {
  sampleIndex: number;
  playbackRate: number;
}

/**
 * Chooses the sample and pitch for one keystroke.
 *
 * Holding or hammering a single key is a different sound from running across
 * the keyboard: the same switch is being hit, so the sample stays and only the
 * pitch moves — audibly, by 5-10%, otherwise consecutive strikes sound like a
 * looped recording. Any other key rotates to a different sample with a subtler
 * ±5%, which is the variation between neighbouring keys on a real board.
 */
export function nextTypingVoice(
  sampleCount: number,
  key: string | null,
  previous: TypingStrike | null,
  random: () => number = Math.random,
): TypingVoice {
  if (sampleCount <= 0) return { sampleIndex: 0, playbackRate: 1 };

  const isRepeat =
    key !== null &&
    previous !== null &&
    previous.key === key &&
    previous.sampleIndex >= 0 &&
    previous.sampleIndex < sampleCount;

  if (isRepeat) {
    const magnitude = 0.05 + random() * 0.05;
    const direction = random() < 0.5 ? -1 : 1;
    return {
      sampleIndex: previous.sampleIndex,
      playbackRate: 1 + direction * magnitude,
    };
  }

  return {
    sampleIndex: pickSampleIndex(sampleCount, previous?.sampleIndex ?? -1, random),
    playbackRate: 0.95 + random() * 0.1,
  };
}

// ── Ambient noises (seamless loops) ──────────────────────

/** Paul Kellet's economy pink-noise filter state. */
function makePinkSource(random: () => number): () => number {
  let b0 = 0, b1 = 0, b2 = 0;
  return () => {
    const white = random() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.963 * b1 + white * 0.2965164;
    b2 = 0.57 * b2 + white * 1.0526913;
    return b0 + b1 + b2 + white * 0.1848;
  };
}

/** Leaky integrator over white noise: the -6 dB/octave of brown noise. */
function makeBrownSource(random: () => number): () => number {
  let b = 0;
  return () => (b = (b + 0.02 * (random() * 2 - 1)) / 1.02);
}

/**
 * Scales measured so each noise plays at -23 LUFS, the loudness the recorded
 * loops are mastered to (scripts/ambient/build.py): switching from rain to
 * brown noise does not jump the volume.
 */
const NOISE_SOURCES: Record<NoiseId, { make: (random: () => number) => () => number; scale: number }> = {
  whitenoise: { make: (random) => () => random() * 2 - 1, scale: 0.085 },
  pinknoise: { make: makePinkSource, scale: 0.042 },
  brownnoise: { make: makeBrownSource, scale: 1.48 },
};

/** Long enough that no rhythm of the noise is heard repeating. */
const NOISE_LOOP_SECONDS = 20;

/** Crossfade the loop seam so the buffer cycles without a click. */
export function makeSeamless(data: Float32Array, fadeSamples: number): void {
  const n = data.length;
  const fade = Math.min(fadeSamples, Math.floor(n / 4));
  for (let i = 0; i < fade; i++) {
    const t = i / fade;
    data[i] = data[i]! * t + data[n - fade + i]! * (1 - t);
  }
  for (let i = 0; i < fade; i++) data[n - fade + i] = data[i + (n - 2 * fade)]!;
}

export function renderNoise(
  data: Float32Array,
  sampleRate: number,
  type: NoiseId,
  random: () => number = Math.random,
): void {
  const { make, scale } = NOISE_SOURCES[type];
  const next = make(random);
  for (let i = 0; i < data.length; i++) data[i] = next() * scale;
  makeSeamless(data, Math.floor(sampleRate * 0.25));
}

function renderNoiseBuffer(ctx: BaseAudioContext, type: NoiseId): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * NOISE_LOOP_SECONDS), ctx.sampleRate);
  renderNoise(buffer.getChannelData(0), ctx.sampleRate, type);
  return buffer;
}

/** De-interleaves decoded samples into an AudioBuffer at their own rate. */
function toAudioBuffer(ctx: BaseAudioContext, samples: AmbientSamples): AudioBuffer {
  const { channels, sampleRate, data } = samples;
  const frames = data.length / channels;
  const buffer = ctx.createBuffer(channels, frames, sampleRate);
  for (let c = 0; c < channels; c++) {
    const out = buffer.getChannelData(c);
    for (let i = 0, j = c; i < frames; i++, j += channels) out[i] = data[j]!;
  }
  return buffer;
}

/**
 * Loads a recorded loop. One missing from the cache (an upgrade from the
 * synthesized sounds, a cleared cache) is downloaded first: the sound starts
 * a moment later instead of not at all.
 */
async function loadRecordedAmbient(ctx: BaseAudioContext, id: RecordedAmbientId): Promise<AudioBuffer> {
  try {
    return toAudioBuffer(ctx, await loadAmbientSamples(id));
  } catch (err) {
    if (!(err instanceof AmbientNotDownloadedError)) throw err;
    await downloadAmbient(id);
    return toAudioBuffer(ctx, await loadAmbientSamples(id));
  }
}

/** Fades so that starting, stopping and switching sounds never clicks. */
const AMBIENT_FADE_IN_SECONDS = 1.5;
const AMBIENT_FADE_OUT_SECONDS = 0.4;

// ── Manager ──────────────────────────────────────────────

function createAudioContext(): AudioContext {
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  return new Ctor();
}

class AudioExperienceManager {
  private typingAudioContext: AudioContext | null = null;
  private ambientAudioContext: AudioContext | null = null;
  private activeSoundpack: SoundpackBuffers | null = null;
  private currentSoundType: SoundType = "none";
  private loadPromise: Promise<void> | null = null;
  private lastStrike: TypingStrike | null = null;
  private ambientSource: { source: AudioBufferSourceNode; fade: GainNode } | null = null;
  private ambientGain: GainNode | null = null;
  /** Bumped by every start and stop, so a load that finishes late is dropped. */
  private ambientRequest = 0;

  private typingVolume = 0.5;
  private ambientVolume = 0.3;

  private initTypingContext() {
    if (!this.typingAudioContext) {
      this.typingAudioContext = createAudioContext();
    }
  }

  private initAmbientContext() {
    if (!this.ambientAudioContext) {
      this.ambientAudioContext = createAudioContext();
      this.ambientGain = this.ambientAudioContext.createGain();
      this.ambientGain.connect(this.ambientAudioContext.destination);
    }
  }

  unlock(): void {
    if (this.typingAudioContext && this.typingAudioContext.state === "suspended") {
      void this.typingAudioContext.resume().catch(() => {});
    }
    if (this.ambientAudioContext && this.ambientAudioContext.state === "suspended") {
      void this.ambientAudioContext.resume().catch(() => {});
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
    if (type === "none") {
      this.currentSoundType = "none";
      this.activeSoundpack = null;
      this.lastStrike = null;
      this.loadPromise = null;
      return;
    }

    if (type === this.currentSoundType && this.activeSoundpack) {
      return;
    }

    if (type === this.currentSoundType && this.loadPromise) {
      return this.loadPromise;
    }

    this.currentSoundType = type;
    this.initTypingContext();
    const ctx = this.typingAudioContext!;

    const runLoad = async () => {
      try {
        if (type in MANIFEST_PACKS) {
          const manifestUrl = MANIFEST_PACKS[type]!;
          const baseDir = manifestUrl.substring(0, manifestUrl.lastIndexOf("/"));
          const response = await fetch(manifestUrl);
          const manifest: SoundpackManifest = await response.json();

          // Collect unique wav filenames
          const uniqueWavs = new Set<string>();
          for (const wav of Object.values(manifest.keys)) {
            uniqueWavs.add(wav);
          }
          for (const wav of manifest.default) {
            uniqueWavs.add(wav);
          }

          // Fetch and decode in parallel
          const bufferCache = new Map<string, AudioBuffer>();
          await Promise.all(
            Array.from(uniqueWavs).map(async (wav) => {
              const fileRes = await fetch(`${baseDir}/${wav}`);
              const buf = await ctx.decodeAudioData(await fileRes.arrayBuffer());
              bufferCache.set(wav, buf);
            }),
          );

          const keyMap = new Map<string, AudioBuffer>();
          for (const [key, wav] of Object.entries(manifest.keys)) {
            const buf = bufferCache.get(wav);
            if (buf) keyMap.set(key, buf);
          }

          const defaultBuffers: AudioBuffer[] = [];
          for (const wav of manifest.default) {
            const buf = bufferCache.get(wav);
            if (buf) defaultBuffers.push(buf);
          }

          this.activeSoundpack = { keyMap, defaultBuffers };
        } else if (type in SAMPLE_PACKS) {
          const urls = SAMPLE_PACKS[type as keyof typeof SAMPLE_PACKS];
          const defaultBuffers = await Promise.all(
            urls.map(async (url) => {
              const response = await fetch(url);
              return ctx.decodeAudioData(await response.arrayBuffer());
            }),
          );
          this.activeSoundpack = { keyMap: new Map(), defaultBuffers };
        }
      } catch (err) {
        console.error("Failed to load typing samples:", err);
        this.activeSoundpack = null;
        this.currentSoundType = "none";
      } finally {
        this.loadPromise = null;
      }
    };

    this.loadPromise = runLoad();
    return this.loadPromise;
  }

  private triggerTypingSound(resolved: ResolvedBuffer, playbackRate: number) {
    if (!this.typingAudioContext) return;
    const source = this.typingAudioContext.createBufferSource();
    source.buffer = resolved.buffer;
    source.playbackRate.value = playbackRate;

    const gain = this.typingAudioContext.createGain();
    gain.gain.value = this.typingVolume * (0.9 + Math.random() * 0.2);

    source.connect(gain);
    gain.connect(this.typingAudioContext.destination);
    source.start(0);
  }

  /** `key` is the physical key that caused the keystroke (`KeyboardEvent.code`). */
  playTyping(key: string | null = null) {
    if (!this.activeSoundpack || !this.typingAudioContext) return;
    const { keyMap, defaultBuffers } = this.activeSoundpack;
    if (keyMap.size === 0 && defaultBuffers.length === 0) return;

    const lastIdx = this.lastStrike?.sampleIndex ?? -1;
    const resolved = resolveSoundpackBuffer(this.activeSoundpack, key, lastIdx);

    const isRepeat =
      key !== null &&
      this.lastStrike !== null &&
      this.lastStrike.key === key;

    let playbackRate = 1.0;
    if (isRepeat) {
      const magnitude = 0.05 + Math.random() * 0.05;
      const direction = Math.random() < 0.5 ? -1 : 1;
      playbackRate = 1 + direction * magnitude;
    } else {
      playbackRate = 0.97 + Math.random() * 0.06;
    }

    this.lastStrike = { key, sampleIndex: resolved.sampleIndex };

    if (this.typingAudioContext.state === "suspended") {
      void this.typingAudioContext.resume().then(() => {
        this.triggerTypingSound(resolved, playbackRate);
      }).catch(() => {});
      return;
    }

    this.triggerTypingSound(resolved, playbackRate);
  }

  async startAmbient(type: AmbientType) {
    this.stopAmbient();
    if (type === "none") return;
    const request = this.ambientRequest;

    this.initAmbientContext();
    const ctx = this.ambientAudioContext!;
    try {
      const buffer = isRecordedAmbient(type)
        ? await loadRecordedAmbient(ctx, type)
        : renderNoiseBuffer(ctx, type);
      if (ctx.state === "suspended") await ctx.resume();
      // Another sound was chosen, or this one stopped, while it loaded.
      if (request !== this.ambientRequest) return;

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const fade = ctx.createGain();
      fade.gain.setValueAtTime(0, ctx.currentTime);
      fade.gain.linearRampToValueAtTime(1, ctx.currentTime + AMBIENT_FADE_IN_SECONDS);
      source.connect(fade);
      fade.connect(this.ambientGain!);

      this.ambientGain!.gain.value = this.ambientVolume;
      source.start(0);
      this.ambientSource = { source, fade };
    } catch (err) {
      if (request === this.ambientRequest) console.error("Failed to start ambient sound:", err);
    }
  }

  stopAmbient() {
    this.ambientRequest++;
    if (!this.ambientSource || !this.ambientAudioContext) return;
    const { source, fade } = this.ambientSource;
    const now = this.ambientAudioContext.currentTime;
    fade.gain.cancelScheduledValues(now);
    fade.gain.setValueAtTime(fade.gain.value, now);
    fade.gain.linearRampToValueAtTime(0, now + AMBIENT_FADE_OUT_SECONDS);
    source.stop(now + AMBIENT_FADE_OUT_SECONDS);
    source.onended = () => fade.disconnect();
    this.ambientSource = null;
  }

  setTypingVolume(v: number) {
    this.typingVolume = v;
  }

  setAmbientVolume(v: number) {
    this.ambientVolume = v;
    if (this.ambientGain) {
      this.ambientGain.gain.setTargetAtTime(v, this.ambientAudioContext!.currentTime, 0.1);
    }
  }

  getDebugState() {
    return {
      hasTypingContext: !!this.typingAudioContext,
      typingContextState: this.typingAudioContext?.state ?? null,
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

