import { afterEach, describe, expect, it, vi } from "vitest";
import { AUDIO_SAMPLE_RATE, createAudioContext, onOutputDeviceChange } from "./audio-context";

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

describe("onOutputDeviceChange", () => {
  it("calls back once for a burst of device changes", () => {
    vi.useFakeTimers();
    const target = new EventTarget();
    const original = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
    Object.defineProperty(navigator, "mediaDevices", { value: target, configurable: true });
    try {
      const changed = vi.fn();
      const stop = onOutputDeviceChange(changed);
      // Plugging a device in fires one event per input and output it brings.
      target.dispatchEvent(new Event("devicechange"));
      target.dispatchEvent(new Event("devicechange"));
      target.dispatchEvent(new Event("devicechange"));
      vi.advanceTimersByTime(600);
      expect(changed).toHaveBeenCalledTimes(1);
      stop();
      target.dispatchEvent(new Event("devicechange"));
      vi.advanceTimersByTime(600);
      expect(changed).toHaveBeenCalledTimes(1);
    } finally {
      if (original) Object.defineProperty(navigator, "mediaDevices", original);
      else delete (navigator as unknown as Record<string, unknown>).mediaDevices;
      vi.useRealTimers();
    }
  });

  it("does nothing where the page is not told about devices", () => {
    const original = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
    Object.defineProperty(navigator, "mediaDevices", { value: undefined, configurable: true });
    try {
      expect(() => onOutputDeviceChange(() => {})()).not.toThrow();
    } finally {
      if (original) Object.defineProperty(navigator, "mediaDevices", original);
      else delete (navigator as unknown as Record<string, unknown>).mediaDevices;
    }
  });
});
