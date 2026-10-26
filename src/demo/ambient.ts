/**
 * The ambient sounds in the demo build. In the app, Rust downloads the
 * recordings and decodes them; here the demo carries one recording per sound
 * next to itself and the browser decodes it, into the same format.
 */
import { AUDIO_SAMPLE_RATE } from "@/lib/audio-context";
import type { DemoHandler } from "./tauri-core";

/** What `AudioContext.decodeAudioData` returns, as far as this file uses it. */
export interface DecodedAudio {
  sampleRate: number;
  numberOfChannels: number;
  length: number;
  getChannelData(channel: number): Float32Array;
}

/**
 * The format of `ambient_load` (src-tauri/src/commands/ambient.rs, `decode`):
 * sample rate and channel count as two little-endian u32, then the
 * interleaved f32 samples.
 */
export function packPcm(audio: DecodedAudio): ArrayBuffer {
  const channels = audio.numberOfChannels;
  const out = new ArrayBuffer(8 + audio.length * channels * 4);
  const header = new DataView(out, 0, 8);
  header.setUint32(0, audio.sampleRate, true);
  header.setUint32(4, channels, true);
  const samples = new Float32Array(out, 8);
  for (let c = 0; c < channels; c++) {
    const data = audio.getChannelData(c);
    for (let i = 0; i < audio.length; i++) samples[i * channels + c] = data[i]!;
  }
  return out;
}

export interface AmbientOptions {
  /** Where the recordings are served, ending with a slash. */
  baseUrl: string;
  /** The sounds the demo carries: `<id>.ogg` under `baseUrl`. */
  ids: string[];
  fetchBytes?: (url: string) => Promise<ArrayBuffer>;
  decode?: (bytes: ArrayBuffer) => Promise<DecodedAudio>;
}

const fetchBytesFromServer = async (url: string) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.arrayBuffer();
};

/** Decoded at the rate the app's own audio contexts use. */
const decodeInBrowser = (bytes: ArrayBuffer) => new OfflineAudioContext(2, 1, AUDIO_SAMPLE_RATE).decodeAudioData(bytes);

export function createAmbientHandlers({
  baseUrl,
  ids,
  fetchBytes = fetchBytesFromServer,
  decode = decodeInBrowser,
}: AmbientOptions): Record<string, DemoHandler> {
  const carried = new Set(ids);
  return {
    ambient_downloaded: () => ids,
    ambient_download: ({ id }: { id: string }) => {
      if (!carried.has(id)) throw new Error("Nella prova c'è una registrazione per ogni suono: le altre sono nell'app.");
      return null;
    },
    ambient_load: async ({ id }: { id: string }) => {
      // The same answer as Rust for a sound that is not on disk.
      if (!carried.has(id)) throw "not-downloaded";
      return packPcm(await decode(await fetchBytes(`${baseUrl}${id}.ogg`)));
    },
  };
}
