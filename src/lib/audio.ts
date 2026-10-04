import { mapCodeToKey } from "./audio-mapping";
import { createAudioContext } from "./audio-context";
export type SoundType = "cherrymx" | "topre" | "cherry-mx-brown" | "none";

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
 * Typing sounds are real recordings shipped as assets. Ambient sounds have
 * their own engine: see ambient-engine.ts.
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

// ── Manager ──────────────────────────────────────────────

class AudioExperienceManager {
  private typingAudioContext: AudioContext | null = null;
  private activeSoundpack: SoundpackBuffers | null = null;
  private currentSoundType: SoundType = "none";
  private loadPromise: Promise<void> | null = null;
  private lastStrike: TypingStrike | null = null;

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

  setTypingVolume(v: number) {
    this.typingVolume = v;
  }

  getDebugState() {
    return {
      hasTypingContext: !!this.typingAudioContext,
      typingContextState: this.typingAudioContext?.state ?? null,
      // A context at the device's own rate can be "running" and silent: see audio-context.ts.
      typingContextSampleRate: this.typingAudioContext?.sampleRate ?? null,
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

