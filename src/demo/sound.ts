/**
 * The demo is silent until the page turns the sound on. The app keeps its
 * own choices and volumes; here what reaches the speakers is scaled, and no
 * keyboard pack or ambient recording is downloaded or decoded before then.
 * Installed before the app draws (setup.ts), so its first sound passes here.
 */
import { audioManager } from "@/lib/audio";
import { ambientEngine, type AmbientTarget } from "@/lib/ambient-engine";

type TypingSound = Parameters<typeof audioManager.loadTypingSound>[0];

let soundOn = false;
let typingVolume = 0.5;
let typingSound: TypingSound | null = null;
let preloadAsked = false;
let ambientTarget: AmbientTarget | null = null;
let real: {
  setTypingVolume: typeof audioManager.setTypingVolume;
  loadTypingSound: typeof audioManager.loadTypingSound;
  preloadTypingSounds: typeof audioManager.preloadTypingSounds;
  apply: typeof ambientEngine.apply;
};

export function muteUntilAsked(): void {
  real = {
    setTypingVolume: audioManager.setTypingVolume.bind(audioManager),
    loadTypingSound: audioManager.loadTypingSound.bind(audioManager),
    preloadTypingSounds: audioManager.preloadTypingSounds.bind(audioManager),
    apply: ambientEngine.apply.bind(ambientEngine),
  };
  audioManager.setTypingVolume = (volume) => {
    typingVolume = volume;
    real.setTypingVolume(soundOn ? volume : 0);
  };
  audioManager.loadTypingSound = async (type) => {
    typingSound = type;
    if (soundOn) await real.loadTypingSound(type);
  };
  audioManager.preloadTypingSounds = async () => {
    preloadAsked = true;
    if (soundOn) await real.preloadTypingSounds();
  };
  // Muted, the mix does not play at all, so its recordings are not decoded.
  ambientEngine.apply = (target) => {
    ambientTarget = target;
    real.apply(soundOn ? target : { ...target, playing: false });
  };
}

export const soundIsOn = () => soundOn;

/** The page's sound switch. */
export function setSound(on: boolean): void {
  soundOn = on;
  audioManager.setTypingVolume(typingVolume);
  if (ambientTarget) ambientEngine.apply(ambientTarget);
  if (!on) return;
  if (typingSound) void real.loadTypingSound(typingSound);
  if (preloadAsked) void real.preloadTypingSounds();
  audioManager.unlock();
  ambientEngine.unlock();
}
