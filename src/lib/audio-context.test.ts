import { afterEach, describe, expect, it, vi } from "vitest";
import { AUDIO_SAMPLE_RATE, createAudioContext } from "./audio-context";

const original = window.AudioContext;

afterEach(() => {
  window.AudioContext = original;
});

describe("createAudioContext", () => {
  it("asks for 48 kHz, whatever rate the output device runs at", () => {
    // WebKit gives a context at the device rate when none is asked for, and
    // at 192 kHz (an audio interface set that high) it plays nothing at all.
    const Ctor = vi.fn();
    window.AudioContext = Ctor as unknown as typeof AudioContext;
    createAudioContext();
    expect(Ctor).toHaveBeenCalledWith({ sampleRate: AUDIO_SAMPLE_RATE });
    expect(AUDIO_SAMPLE_RATE).toBe(48000);
  });

  it("falls back to the device rate where the option is refused", () => {
    const Ctor = vi.fn(function (this: unknown, options?: AudioContextOptions) {
      if (options) throw new DOMException("not supported", "NotSupportedError");
    });
    window.AudioContext = Ctor as unknown as typeof AudioContext;
    expect(() => createAudioContext()).not.toThrow();
    expect(Ctor).toHaveBeenLastCalledWith();
  });
});
