import {
  AMBIENT_CHANNELS,
  AMBIENT_CHANNEL_IDS,
  channelOfVariant,
  migrateAmbientSound,
  type AmbientVariant,
  type ChannelId,
} from "./ambient-sounds";

/**
 * The ambient mixer's state, as kept in the settings: every channel is always
 * there, so a channel switched off remembers its take and its volume. Saved
 * mixes keep only the channels that were on, and never the master volume,
 * which belongs to the machine rather than to the atmosphere.
 */

export interface AmbientChannelState {
  on: boolean;
  /** 0–1 */
  volume: number;
  variant: AmbientVariant;
}

export type AmbientMix = Record<ChannelId, AmbientChannelState>;

export type SavedMixChannels = Partial<Record<ChannelId, { volume: number; variant: AmbientVariant }>>;

export interface SavedAmbientMix {
  id: string;
  name: string;
  channels: SavedMixChannels;
}

export const MAX_SAVED_MIXES = 20;
export const MAX_MIX_NAME = 40;
const DEFAULT_VOLUME = 0.5;
const MIGRATED_VOLUME = 0.7;
/** Volumes this close count as equal when telling which saved mix is active. */
const VOLUME_TOLERANCE = 0.005;

const CHANNEL_DEFS = new Map(AMBIENT_CHANNELS.map((c) => [c.id, c]));

function firstVariant(id: ChannelId): AmbientVariant {
  return CHANNEL_DEFS.get(id)!.variants[0]!.id;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normVolume(value: unknown): number {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : DEFAULT_VOLUME;
}

/** The take if it belongs to the channel, else the channel's first take. */
function normVariant(id: ChannelId, value: unknown): AmbientVariant {
  return typeof value === "string" && channelOfVariant(value) === id
    ? (value as AmbientVariant)
    : firstVariant(id);
}

export function defaultAmbientMix(): AmbientMix {
  const mix = {} as AmbientMix;
  for (const id of AMBIENT_CHANNEL_IDS) {
    mix[id] = { on: false, volume: DEFAULT_VOLUME, variant: firstVariant(id) };
  }
  return mix;
}

/**
 * Brings a mix read from the settings file back to a valid one: channels it
 * does not know are dropped, missing ones get their default, and every value
 * out of range is clamped or reset. A file edited by hand, or written by
 * another version, must not break the mixer.
 */
export function normalizeAmbientMix(raw: unknown): AmbientMix {
  const mix = defaultAmbientMix();
  if (!isRecord(raw)) return mix;
  for (const id of AMBIENT_CHANNEL_IDS) {
    const channel = raw[id];
    if (!isRecord(channel)) continue;
    mix[id] = {
      on: channel.on === true,
      volume: normVolume(channel.volume),
      variant: normVariant(id, channel.variant),
    };
  }
  return mix;
}

function newMixId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `mix-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Same as `normalizeAmbientMix`, for the saved mixes. */
export function normalizeSavedMixes(raw: unknown): SavedAmbientMix[] {
  if (!Array.isArray(raw)) return [];
  const out: SavedAmbientMix[] = [];
  for (const item of raw) {
    if (out.length >= MAX_SAVED_MIXES) break;
    if (!isRecord(item) || typeof item.name !== "string" || !isRecord(item.channels)) continue;
    const name = item.name.trim().slice(0, MAX_MIX_NAME);
    if (!name) continue;
    const channels: SavedMixChannels = {};
    for (const id of AMBIENT_CHANNEL_IDS) {
      const channel = item.channels[id];
      if (!isRecord(channel) || typeof channel.variant !== "string") continue;
      if (channelOfVariant(channel.variant) !== id) continue;
      channels[id] = { volume: normVolume(channel.volume), variant: channel.variant as AmbientVariant };
    }
    if (Object.keys(channels).length === 0) continue;
    out.push({ id: typeof item.id === "string" && item.id ? item.id : newMixId(), name, channels });
  }
  return out;
}

/**
 * The single `ambientSound` of earlier versions, as a mix: its channel on, a
 * little under full volume since it used to be the only sound, and playing.
 * No sound, or one that no longer exists, is a silent default mix.
 */
export function migrateLegacyAmbientSound(raw: unknown): { mix: AmbientMix; playing: boolean } {
  const mix = defaultAmbientMix();
  const sound = migrateAmbientSound(raw);
  if (sound === "none") return { mix, playing: false };
  const channel = channelOfVariant(sound)!;
  mix[channel] = { on: true, volume: MIGRATED_VOLUME, variant: sound };
  return { mix, playing: true };
}

/** The channels that are on, as a saved mix stores them. */
export function activeChannels(mix: AmbientMix): SavedMixChannels {
  const out: SavedMixChannels = {};
  for (const id of AMBIENT_CHANNEL_IDS) {
    const { on, volume, variant } = mix[id];
    if (on) out[id] = { volume, variant };
  }
  return out;
}

function sameChannels(a: SavedMixChannels, b: SavedMixChannels): boolean {
  const ids = AMBIENT_CHANNEL_IDS.filter((id) => a[id] || b[id]);
  if (ids.length === 0) return false;
  return ids.every((id) => {
    const x = a[id];
    const y = b[id];
    return !!x && !!y && x.variant === y.variant && Math.abs(x.volume - y.volume) < VOLUME_TOLERANCE;
  });
}

/**
 * The saved mix the mixer is currently playing, worked out rather than
 * stored: the first one whose channels are exactly the channels that are on.
 * Touching a volume after recalling a mix therefore makes it custom again,
 * with no state to keep in step.
 */
export function findActiveMix(mix: AmbientMix, saved: SavedAmbientMix[]): SavedAmbientMix | null {
  const active = activeChannels(mix);
  return saved.find((m) => sameChannels(active, m.channels)) ?? null;
}

/** The mix's channels on with their take and volume, every other channel off. */
export function applySavedMix(mix: AmbientMix, saved: SavedAmbientMix): AmbientMix {
  const out = {} as AmbientMix;
  for (const id of AMBIENT_CHANNEL_IDS) {
    const channel = saved.channels[id];
    out[id] = channel
      ? { on: true, volume: channel.volume, variant: channel.variant }
      : { ...mix[id], on: false };
  }
  return out;
}

export type MixNameError = "empty" | "tooLong" | "duplicate";

const nameKey = (name: string) => name.trim().toLocaleLowerCase();

/** `exceptId` is the mix being renamed, which may keep its own name. */
export function validateMixName(
  name: string,
  saved: SavedAmbientMix[],
  exceptId?: string,
): MixNameError | null {
  const trimmed = name.trim();
  if (!trimmed) return "empty";
  if (trimmed.length > MAX_MIX_NAME) return "tooLong";
  const key = nameKey(trimmed);
  if (saved.some((m) => m.id !== exceptId && nameKey(m.name) === key)) return "duplicate";
  return null;
}

/** "Mix 1", "Mix 2"…: the first numbered name no saved mix uses. */
export function nextMixName(saved: SavedAmbientMix[], base: string): string {
  const taken = new Set(saved.map((m) => nameKey(m.name)));
  for (let n = 1; ; n++) {
    const candidate = `${base} ${n}`;
    if (!taken.has(nameKey(candidate))) return candidate;
  }
}

export function createSavedMix(name: string, mix: AmbientMix): SavedAmbientMix {
  return { id: newMixId(), name: name.trim(), channels: activeChannels(mix) };
}
