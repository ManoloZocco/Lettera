import { describe, expect, it } from "vitest";
import { parseAmbientSamples } from "@/lib/ambient-sounds";
import { createAmbientHandlers, packPcm, type DecodedAudio } from "./ambient";

function stereo(left: number[], right: number[], sampleRate = 48000): DecodedAudio {
  return {
    sampleRate,
    numberOfChannels: 2,
    length: left.length,
    getChannelData: (c) => Float32Array.from(c === 0 ? left : right),
  };
}

describe("i suoni ambientali nella prova", () => {
  it("impacchetta l'audio decodificato come ambient_load di Rust", () => {
    const packed = packPcm(stereo([0.1, 0.2], [-0.1, -0.2]));
    expect(packed.byteLength).toBe(8 + 2 * 2 * 4);
    const parsed = parseAmbientSamples(packed);
    expect(parsed.sampleRate).toBe(48000);
    expect(parsed.channels).toBe(2);
    expect(Array.from(parsed.data).map((x) => Math.round(x * 10) / 10)).toEqual([0.1, -0.1, 0.2, -0.2]);
  });

  it("dà come già scaricati solo i suoni che la prova ha con sé", async () => {
    const handlers = createAmbientHandlers({ baseUrl: "ambient/", ids: ["rain-countryside"], decode: async () => stereo([0], [0]) });
    expect(await handlers.ambient_downloaded!({})).toEqual(["rain-countryside"]);
  });

  it("carica un suono dal file servito accanto alla prova", async () => {
    const urls: string[] = [];
    const handlers = createAmbientHandlers({
      baseUrl: "ambient/",
      ids: ["rain-countryside"],
      fetchBytes: async (url) => (urls.push(url), new ArrayBuffer(4)),
      decode: async () => stereo([0.5], [0.25], 44100),
    });
    const parsed = parseAmbientSamples((await handlers.ambient_load!({ id: "rain-countryside" })) as ArrayBuffer);
    expect(urls).toEqual(["ambient/rain-countryside.ogg"]);
    expect(parsed.sampleRate).toBe(44100);
  });

  it("rifiuta i suoni che la prova non ha, come se non fossero scaricati", async () => {
    const handlers = createAmbientHandlers({ baseUrl: "ambient/", ids: [], decode: async () => stereo([0], [0]) });
    await expect(Promise.resolve().then(() => handlers.ambient_load!({ id: "cafe-crowded" }))).rejects.toBe("not-downloaded");
    await expect(Promise.resolve().then(() => handlers.ambient_download!({ id: "cafe-crowded" }))).rejects.toBeTruthy();
  });
});
