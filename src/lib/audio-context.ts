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
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  try {
    return new Ctor({ sampleRate: AUDIO_SAMPLE_RATE });
  } catch {
    // An engine that refuses the option (or the rate) still gets a context.
    return new Ctor();
  }
}
