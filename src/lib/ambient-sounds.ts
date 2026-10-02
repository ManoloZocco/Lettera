import { Channel, invoke } from "@tauri-apps/api/core";
import catalog from "../../src-tauri/ambient-catalog.json";

/**
 * Ambient sounds: three noises generated in code, and recorded loops that are
 * downloaded on first use (see src-tauri/src/commands/ambient.rs). The ids of
 * the recorded ones are those of src-tauri/ambient-catalog.json, which a test
 * keeps in step with this list.
 */

export const NOISE_IDS = ["whitenoise", "pinknoise", "brownnoise"] as const;
export type NoiseId = (typeof NOISE_IDS)[number];

export const RECORDED_AMBIENT_IDS = [
  "rain-countryside",
  "rain-courtyard",
  "storm-balcony",
  "storm-distant",
  "fireplace-room",
  "fireplace-crackle",
  "stream-gentle",
  "stream-forest",
  "waves-steady",
  "waves-baltic",
  "cafe-crowded",
  "cafe-tokyo",
] as const;
export type RecordedAmbientId = (typeof RECORDED_AMBIENT_IDS)[number];

export type AmbientType = "none" | NoiseId | RecordedAmbientId;

/** Anything a mixer channel can play. */
export type AmbientVariant = NoiseId | RecordedAmbientId;

export const AMBIENT_CHANNEL_IDS = ["rain", "storm", "fireplace", "stream", "waves", "cafe", "noise"] as const;
export type ChannelId = (typeof AMBIENT_CHANNEL_IDS)[number];

export interface AmbientChannelDef {
  id: ChannelId;
  /** i18n key of the channel's name. */
  labelKey: string;
  /** The takes the channel can play, the first being its default. */
  variants: { id: AmbientVariant; labelKey: string }[];
}

/**
 * The mixer's channels: one per place, each with its takes, and the noises.
 * Channel keys live under `.group.` so that no label key is the prefix of
 * another, which i18next's nested lookup would trip over.
 */
export const AMBIENT_CHANNELS: AmbientChannelDef[] = [
  {
    id: "rain",
    labelKey: "settings.experience.ambient.group.rain",
    variants: [
      { id: "rain-countryside", labelKey: "settings.experience.ambient.rain.countryside" },
      { id: "rain-courtyard", labelKey: "settings.experience.ambient.rain.courtyard" },
    ],
  },
  {
    id: "storm",
    labelKey: "settings.experience.ambient.group.storm",
    variants: [
      { id: "storm-balcony", labelKey: "settings.experience.ambient.storm.balcony" },
      { id: "storm-distant", labelKey: "settings.experience.ambient.storm.distant" },
    ],
  },
  {
    id: "fireplace",
    labelKey: "settings.experience.ambient.group.fireplace",
    variants: [
      { id: "fireplace-room", labelKey: "settings.experience.ambient.fireplace.room" },
      { id: "fireplace-crackle", labelKey: "settings.experience.ambient.fireplace.crackle" },
    ],
  },
  {
    id: "stream",
    labelKey: "settings.experience.ambient.group.stream",
    variants: [
      { id: "stream-gentle", labelKey: "settings.experience.ambient.stream.gentle" },
      { id: "stream-forest", labelKey: "settings.experience.ambient.stream.forest" },
    ],
  },
  {
    id: "waves",
    labelKey: "settings.experience.ambient.group.waves",
    variants: [
      { id: "waves-steady", labelKey: "settings.experience.ambient.waves.steady" },
      { id: "waves-baltic", labelKey: "settings.experience.ambient.waves.baltic" },
    ],
  },
  {
    id: "cafe",
    labelKey: "settings.experience.ambient.group.cafe",
    variants: [
      { id: "cafe-crowded", labelKey: "settings.experience.ambient.cafe.crowded" },
      { id: "cafe-tokyo", labelKey: "settings.experience.ambient.cafe.tokyo" },
    ],
  },
  {
    id: "noise",
    labelKey: "settings.experience.ambient.group.noise",
    variants: [
      { id: "whitenoise", labelKey: "settings.experience.ambient.noise.white" },
      { id: "pinknoise", labelKey: "settings.experience.ambient.noise.pink" },
      { id: "brownnoise", labelKey: "settings.experience.ambient.noise.brown" },
    ],
  },
];

const CHANNEL_OF_VARIANT = new Map<string, ChannelId>(
  AMBIENT_CHANNELS.flatMap((c) => c.variants.map((v) => [v.id, c.id] as const)),
);

/** The channel a variant belongs to, or null for an unknown id. */
export function channelOfVariant(variant: string): ChannelId | null {
  return CHANNEL_OF_VARIANT.get(variant) ?? null;
}

/** Download size in bytes, from the catalog the Rust side verifies against. */
export function ambientDownloadSize(id: RecordedAmbientId): number {
  return catalog.sounds.find((s) => s.id === id)?.size ?? 0;
}

export function isRecordedAmbient(value: string): value is RecordedAmbientId {
  return (RECORDED_AMBIENT_IDS as readonly string[]).includes(value);
}

export function isNoise(value: string): value is NoiseId {
  return (NOISE_IDS as readonly string[]).includes(value);
}

/**
 * The synthesized rain and forest were replaced by recordings. A settings
 * file written before that still names them; it gets the nearest recording
 * (downloaded the first time it plays) instead of silence with no button
 * selected. Anything else unknown falls back to no sound.
 */
export function migrateAmbientSound(value: unknown): AmbientType {
  if (value === "rain") return "rain-countryside";
  if (value === "forest") return "stream-forest";
  if (typeof value === "string" && (value === "none" || isNoise(value) || isRecordedAmbient(value))) {
    return value;
  }
  return "none";
}

// ── Download and decoding (Rust side) ─────────────────────

export interface AmbientProgress {
  downloaded: number;
  total: number;
}

/** Raised by `loadAmbientSamples` when the sound is not (or no longer) in the cache. */
export class AmbientNotDownloadedError extends Error {
  constructor(id: string) {
    super(`Ambient sound "${id}" is not downloaded`);
    this.name = "AmbientNotDownloadedError";
  }
}

export interface AmbientSamples {
  sampleRate: number;
  channels: number;
  /** Interleaved samples. */
  data: Float32Array;
}

/** The recorded sounds already in the cache. */
export async function listDownloadedAmbient(): Promise<RecordedAmbientId[]> {
  const ids = await invoke<string[]>("ambient_downloaded");
  return ids.filter(isRecordedAmbient);
}

export async function downloadAmbient(
  id: RecordedAmbientId,
  onProgress?: (progress: AmbientProgress) => void,
): Promise<void> {
  const channel = new Channel<AmbientProgress>();
  if (onProgress) channel.onmessage = onProgress;
  await invoke("ambient_download", { id, onProgress: channel });
}

/**
 * Parses what `ambient_load` returns: sample rate and channel count as two
 * little-endian u32, then the interleaved f32 samples.
 */
export function parseAmbientSamples(buffer: ArrayBuffer): AmbientSamples {
  const header = new DataView(buffer, 0, 8);
  const sampleRate = header.getUint32(0, true);
  const channels = header.getUint32(4, true);
  if (!sampleRate || !channels || (buffer.byteLength - 8) % (4 * channels) !== 0) {
    throw new Error("Malformed ambient sound data");
  }
  return { sampleRate, channels, data: new Float32Array(buffer, 8) };
}

export async function loadAmbientSamples(id: RecordedAmbientId): Promise<AmbientSamples> {
  try {
    return parseAmbientSamples(await invoke<ArrayBuffer>("ambient_load", { id }));
  } catch (err) {
    if (err === "not-downloaded") throw new AmbientNotDownloadedError(id);
    throw err;
  }
}
