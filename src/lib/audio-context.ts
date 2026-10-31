/**
 * The rate every Web Audio context in Lettera runs at.
 *
 * Without one, WebKit opens the context at the output device's own rate, and
 * at 192 kHz (an audio interface set that high, a Focusrite Scarlett for
 * one) such a context reports "running" and plays nothing: the typing sounds
 * and the ambient mixer looked on and stayed silent. At 48 kHz the system
 * resamples to the device and they play. The recordings are 44.1/48 kHz, so
 * nothing is lost.
 */
export const AUDIO_SAMPLE_RATE = 48000;

export function createAudioContext(): AudioContext {
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) throw new Error("Web Audio is not available in this environment");
  try {
    return new Ctor({ sampleRate: AUDIO_SAMPLE_RATE });
  } catch {
    // An engine that refuses the option (or the rate) still gets a context.
    return new Ctor();
  }
}

/** Plugging a device in fires one event per input and output it brings. */
const DEVICE_CHANGE_SETTLE_MS = 500;

/**
 * Calls `changed` once the audio devices have changed: headphones plugged in,
 * an interface unplugged, a laptop taken from the desk to the office. A Web
 * Audio context stays on the output device it was created on and plays into
 * it even once it is gone, so the engines open a new one when this fires.
 * Returns the function that stops listening.
 */
export function onOutputDeviceChange(changed: () => void): () => void {
  const devices = typeof navigator === "undefined" ? undefined : navigator.mediaDevices;
  if (!devices) return () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const onChange = () => {
    clearTimeout(timer);
    timer = setTimeout(changed, DEVICE_CHANGE_SETTLE_MS);
  };
  devices.addEventListener("devicechange", onChange);
  return () => {
    clearTimeout(timer);
    devices.removeEventListener("devicechange", onChange);
  };
}
