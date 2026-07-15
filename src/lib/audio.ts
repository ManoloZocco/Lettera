export type SoundType = "typewriter" | "mechanical" | "click" | "none";
export type AmbientType = "rain" | "forest" | "whitenoise" | "none";

/**
 * All sounds are synthesized procedurally with the Web Audio API — no audio
 * assets are bundled. Typing sounds are short one-shot buffers; ambient
 * sounds are longer seamless loops with texture baked in at generation time.
 */

// ── Synthesis helpers ────────────────────────────────────

function createBuffer(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  return ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
}

/** Exponential decay envelope: 1 → ~0 over `samples`. */
function decay(i: number, samples: number, sharpness = 5): number {
  return Math.exp((-sharpness * i) / samples);
}

/** Paul Kellet's economy pink-noise filter state. */
function makePinkSource(): () => number {
  let b0 = 0, b1 = 0, b2 = 0;
  return () => {
    const white = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.963 * b1 + white * 0.2965164;
    b2 = 0.57 * b2 + white * 1.0526913;
    return (b0 + b1 + b2 + white * 0.1848) * 0.18;
  };
}

/** One-pole low-pass; alpha in (0,1], lower = darker. */
function makeLowpass(alpha: number): (x: number) => number {
  let y = 0;
  return (x: number) => (y += alpha * (x - y));
}

/** Crossfade the loop seam so ambient buffers cycle without a click. */
function makeSeamless(data: Float32Array, fadeSamples: number): void {
  const n = data.length;
  const fade = Math.min(fadeSamples, Math.floor(n / 4));
  for (let i = 0; i < fade; i++) {
    const t = i / fade;
    data[i] = data[i]! * t + data[n - fade + i]! * (1 - t);
  }
  for (let i = 0; i < fade; i++) data[n - fade + i] = data[i + (n - 2 * fade)]!;
}

// ── Typing sounds (one-shot) ─────────────────────────────

function renderTypingBuffer(ctx: BaseAudioContext, type: Exclude<SoundType, "none">): AudioBuffer {
  const sr = ctx.sampleRate;
  const buffer = createBuffer(ctx, type === "typewriter" ? 0.09 : type === "mechanical" ? 0.07 : 0.035);
  const data = buffer.getChannelData(0);
  const n = data.length;

  if (type === "typewriter") {
    // Metallic strike: bright noise burst + a resonant ping + low thud.
    const lp = makeLowpass(0.6);
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const noise = lp(Math.random() * 2 - 1) * decay(i, n, 9);
      const ping = Math.sin(2 * Math.PI * 3200 * t) * 0.35 * decay(i, n, 14);
      const thud = Math.sin(2 * Math.PI * 140 * t) * 0.5 * decay(i, n, 7);
      data[i] = (noise * 0.8 + ping + thud) * 0.6;
    }
  } else if (type === "mechanical") {
    // Keyboard clack: two noise transients (down + bottom-out).
    const lp = makeLowpass(0.45);
    const second = Math.floor(n * 0.45);
    for (let i = 0; i < n; i++) {
      let v = lp(Math.random() * 2 - 1) * decay(i, n, 12);
      if (i >= second) v += (Math.random() * 2 - 1) * 0.5 * decay(i - second, n - second, 10);
      data[i] = v * 0.55;
    }
  } else {
    // Soft click: very short dark noise tick.
    const lp = makeLowpass(0.25);
    for (let i = 0; i < n; i++) {
      data[i] = lp(Math.random() * 2 - 1) * decay(i, n, 10) * 0.5;
    }
  }
  return buffer;
}

// ── Ambient sounds (seamless loops) ──────────────────────

const AMBIENT_LOOP_SECONDS = 10;

function renderAmbientBuffer(ctx: BaseAudioContext, type: Exclude<AmbientType, "none">): AudioBuffer {
  const sr = ctx.sampleRate;
  const buffer = createBuffer(ctx, AMBIENT_LOOP_SECONDS);
  const data = buffer.getChannelData(0);
  const n = data.length;

  if (type === "whitenoise") {
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * 0.28;
  } else if (type === "rain") {
    // Steady pink-noise hiss + sparse brighter droplet transients.
    const pink = makePinkSource();
    const hiss = makeLowpass(0.35);
    for (let i = 0; i < n; i++) data[i] = hiss(pink()) * 1.1;
    const droplets = 220;
    for (let d = 0; d < droplets; d++) {
      const start = Math.floor(Math.random() * (n - sr * 0.03));
      const len = Math.floor(sr * (0.008 + Math.random() * 0.02));
      const amp = 0.05 + Math.random() * 0.12;
      for (let i = 0; i < len && start + i < n; i++) {
        data[start + i]! += (Math.random() * 2 - 1) * amp * decay(i, len, 6);
      }
    }
  } else {
    // Forest: slow wind (deep-filtered noise with LFO swells) + soft chirps.
    const pink = makePinkSource();
    const wind = makeLowpass(0.06);
    for (let i = 0; i < n; i++) {
      const lfo = 0.55 + 0.45 * Math.sin((2 * Math.PI * i) / n + Math.sin((4 * Math.PI * i) / n) * 0.8);
      data[i] = wind(pink()) * lfo * 2.4;
    }
    const chirps = 14;
    for (let c = 0; c < chirps; c++) {
      const start = Math.floor(Math.random() * (n - sr * 0.25));
      const len = Math.floor(sr * (0.06 + Math.random() * 0.12));
      const f0 = 2200 + Math.random() * 1800;
      const glide = (Math.random() - 0.3) * 1200;
      const amp = 0.02 + Math.random() * 0.035;
      for (let i = 0; i < len && start + i < n; i++) {
        const t = i / sr;
        const env = Math.sin((Math.PI * i) / len);
        data[start + i]! += Math.sin(2 * Math.PI * (f0 + glide * (i / len)) * t) * amp * env;
      }
    }
  }

  makeSeamless(data, Math.floor(sr * 0.25));
  return buffer;
}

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
  private typingBuffer: AudioBuffer | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private ambientGain: GainNode | null = null;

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

  async loadTypingSound(type: SoundType) {
    if (type === "none") {
      this.typingBuffer = null;
      return;
    }
    this.initTypingContext();
    try {
      this.typingBuffer = renderTypingBuffer(this.typingAudioContext!, type);
    } catch (err) {
      console.error("Failed to synthesize typing sound:", err);
    }
  }

  playTyping() {
    if (!this.typingBuffer || !this.typingAudioContext) return;

    if (this.typingAudioContext.state === "suspended") {
      this.typingAudioContext.resume();
    }

    const source = this.typingAudioContext.createBufferSource();
    source.buffer = this.typingBuffer;

    const gain = this.typingAudioContext.createGain();
    // Add slight random pitch/volume for more "organic" feel
    source.playbackRate.value = 0.95 + Math.random() * 0.1;
    gain.gain.value = this.typingVolume * (0.9 + Math.random() * 0.2);

    source.connect(gain);
    gain.connect(this.typingAudioContext.destination);
    source.start(0);
  }

  async startAmbient(type: AmbientType) {
    this.stopAmbient();
    if (type === "none") return;

    this.initAmbientContext();
    try {
      const buffer = renderAmbientBuffer(this.ambientAudioContext!, type);

      if (this.ambientAudioContext!.state === "suspended") {
        await this.ambientAudioContext!.resume();
      }

      this.ambientSource = this.ambientAudioContext!.createBufferSource();
      this.ambientSource.buffer = buffer;
      this.ambientSource.loop = true;

      this.ambientGain!.gain.value = this.ambientVolume;
      this.ambientSource.connect(this.ambientGain!);
      this.ambientSource.start(0);
    } catch (err) {
      console.error("Failed to start ambient sound:", err);
    }
  }

  stopAmbient() {
    if (this.ambientSource) {
      this.ambientSource.stop();
      this.ambientSource = null;
    }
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
}

export const audioManager = new AudioExperienceManager();
