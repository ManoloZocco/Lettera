/**
 * Previews of the typing sounds, chosen in Settings.
 *
 * WebKit lets only one window's Web Audio be heard at a time: whichever
 * window starts playing first keeps the output, and the other plays into
 * silence while reporting a "running" context. A preview played by the
 * settings window therefore left the editor mute when the user went back to
 * typing (seen with an audio interface at 192 kHz). So every sound comes from
 * the editor window: the settings window asks it to play the preview instead
 * of opening an audio context of its own.
 */

import type { SoundType } from "@/lib/audio";
import { audioManager } from "@/lib/audio";
import { isSettingsWindow } from "@/lib/settings-window";

export const SOUND_PREVIEW_EVENT = "sound://preview";
/** Sent when the sound settings open, so the first preview needs no decoding. */
export const SOUND_PRELOAD_EVENT = "sound://preload";
const EDITOR_WINDOW_LABEL = "main";
const SOUNDS: readonly SoundType[] = ["cherrymx", "topre", "cherry-mx-brown"];

export interface SoundPreview {
  sound: SoundType;
  volume: number;
}

/** One keystroke of `sound`, here. */
async function playHere({ sound, volume }: SoundPreview): Promise<void> {
  audioManager.setTypingVolume(volume);
  await audioManager.loadTypingSound(sound);
  audioManager.playTyping("Space");
}

/**
 * Plays one keystroke of `preview.sound`: from the editor window when called
 * in the settings window, here otherwise. The settings window never plays it
 * itself, not even when the editor cannot be reached: an audio context of its
 * own would keep the output and silence the editor for the rest of the session.
 */
export async function previewTypingSound(preview: SoundPreview, windowLabel: string | null): Promise<void> {
  if (preview.sound === "none") return;
  if (isSettingsWindow(windowLabel)) {
    await askEditor(SOUND_PREVIEW_EVENT, preview);
    return;
  }
  await playHere(preview);
}

async function askEditor(event: string, payload: unknown): Promise<void> {
  try {
    const { emitTo } = await import("@tauri-apps/api/event");
    await emitTo(EDITOR_WINDOW_LABEL, event, payload);
  } catch (err) {
    console.warn("The editor window could not play the sound preview:", err);
  }
}

/**
 * Has every pack decoded ahead of time, where previews will play: a per-key
 * pack takes about a quarter of a second, which a click would otherwise wait.
 */
export async function preloadTypingSounds(windowLabel: string | null): Promise<void> {
  if (isSettingsWindow(windowLabel)) {
    await askEditor(SOUND_PRELOAD_EVENT, null);
    return;
  }
  await audioManager.preloadTypingSounds();
}

function isPreview(value: unknown): value is SoundPreview {
  const v = value as Partial<SoundPreview> | null;
  return (
    typeof v === "object" && v !== null &&
    SOUNDS.includes(v.sound as SoundType) &&
    typeof v.volume === "number" && v.volume >= 0 && v.volume <= 1
  );
}

/** In the editor window: plays the previews the settings window asks for. */
export async function listenForSoundPreviews(): Promise<() => void> {
  const { listen } = await import("@tauri-apps/api/event");
  const stops = await Promise.all([
    listen<unknown>(SOUND_PREVIEW_EVENT, (event) => {
      if (isPreview(event.payload)) void playHere(event.payload);
    }),
    listen(SOUND_PRELOAD_EVENT, () => void audioManager.preloadTypingSounds()),
  ]);
  return () => stops.forEach((stop) => stop());
}
