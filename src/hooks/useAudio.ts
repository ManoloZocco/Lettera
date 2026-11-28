import { useEffect } from "react";
import type { Transaction } from "@tiptap/pm/state";
import { ReplaceAroundStep, ReplaceStep } from "@tiptap/pm/transform";
import { useAppStore } from "@/stores/app-store";
import { audioManager } from "@/lib/audio";
import { mapCodeToKey } from "@/lib/audio-mapping";
import { ambientEngine } from "@/lib/ambient-engine";
import { listenForSoundPreviews } from "@/lib/sound-preview";
import { onOutputDeviceChange } from "@/lib/audio-context";

/**
 * Whether a transaction is the user actually typing — text inserted or removed,
 * as opposed to moving the caret or toggling a mark.
 *
 * The step kinds are matched with `instanceof` rather than by class name:
 * bundlers rename classes (the dev pre-bundle turns `ReplaceStep` into
 * `_ReplaceStep`, a production build shortens it further), so a name
 * comparison silently matches nothing.
 */
export function isTypingTransaction(transaction: Transaction): boolean {
  if (!transaction.docChanged || transaction.getMeta("preventAudio")) return false;
  return transaction.steps.some(
    (step) => step instanceof ReplaceStep || step instanceof ReplaceAroundStep,
  );
}

/** How long after a keydown a document change still counts as that keystroke. */
const KEY_MATCH_WINDOW_MS = 250;

export interface KeyStrokeState {
  code: string;
  at: number;
  isRepeat: boolean;
}

/**
 * Determines whether a typing sound should play for a document transaction.
 * Suppresses playback if the transaction was produced by an OS auto-repeat
 * when a key is continuously held down.
 */
export function shouldPlayTypingSound(
  lastKey: KeyStrokeState | null,
  now: number,
  windowMs = KEY_MATCH_WINDOW_MS,
): { play: boolean; code: string | null } {
  if (!lastKey) {
    return { play: true, code: null };
  }
  const isFresh = now - lastKey.at < windowMs;
  if (isFresh && lastKey.isRepeat) {
    return { play: false, code: null };
  }
  return { play: true, code: isFresh ? lastKey.code : null };
}

/**
 * Modifier and lock/toggle keys that never auto-repeat typematically.
 * On macOS, CapsLock is a hardware toggle whose locked state causes the OS/browser
 * to omit keyup while active. Therefore, every keydown for these keys represents
 * an intentional physical press (both activating and deactivating CapsLock).
 */
const NON_REPEATING_KEYS = new Set([
  "CapsLock",
  "ShiftLeft",
  "ShiftRight",
  "ControlLeft",
  "ControlRight",
  "AltLeft",
  "AltRight",
  "MetaLeft",
  "MetaRight",
  "Fn",
  "NumLock",
  "ScrollLock",
]);

/**
 * Tracks physical key down/up states to distinguish initial mechanical key strikes
 * from typematic OS auto-repeats (both via `e.repeat` and active `pressedKeys` set).
 */
export class KeyRepeatTracker {
  private pressedKeys = new Set<string>();
  private lastKey: KeyStrokeState | null = null;
  private lastCapsLockActive: boolean | null = null;

  onKeyDown(
    code: string,
    repeat: boolean,
    now: number,
    getModifierState?: (key: string) => boolean,
  ): KeyStrokeState {
    if (getModifierState) {
      this.lastCapsLockActive = getModifierState("CapsLock");
    } else if (code === "CapsLock") {
      this.lastCapsLockActive = true;
    }

    if (NON_REPEATING_KEYS.has(code)) {
      this.lastKey = { code, at: now, isRepeat: false };
      return this.lastKey;
    }

    const isRepeat = repeat || this.pressedKeys.has(code);
    this.pressedKeys.add(code);
    this.lastKey = { code, at: now, isRepeat };
    return this.lastKey;
  }

  onKeyUp(
    code: string,
    getModifierState?: (key: string) => boolean,
    now = performance.now(),
  ): { playSound: boolean; code?: string } {
    this.pressedKeys.delete(code);
    if (this.lastKey?.code === code) {
      this.lastKey = null;
    }
    // A key pressed while ⌘ was down never sends its keyup on macOS: once ⌘
    // comes up, forget it, or its next press would pass for a held key.
    if (mapCodeToKey(code) === "command") this.pressedKeys.clear();

    // On macOS WebKit, deactivating CapsLock (turning OFF) dispatches ONLY a keyup event;
    // no keydown event is ever emitted on deactivation.
    // If CapsLock transitioned from ON (or uninitialized) to OFF, this keyup represents
    // the physical strike deactivating CapsLock and must play typing audio.
    if (code === "CapsLock") {
      const currentActive = getModifierState ? getModifierState("CapsLock") : false;
      const isDeactivating = currentActive === false && this.lastCapsLockActive !== false;
      this.lastCapsLockActive = currentActive;
      if (isDeactivating) {
        this.lastKey = { code, at: now, isRepeat: false };
        return { playSound: true, code: "CapsLock" };
      }
    } else if (getModifierState) {
      this.lastCapsLockActive = getModifierState("CapsLock");
    }

    return { playSound: false };
  }

  onBlur(): void {
    this.pressedKeys.clear();
    this.lastKey = null;
    this.lastCapsLockActive = null;
  }

  getLastKey(): KeyStrokeState | null {
    return this.lastKey;
  }
}

export function useAudio() {
  const typingSound = useAppStore((s) => s.settings.typingSound);
  const typingVolume = useAppStore((s) => s.settings.typingVolume);
  const ambientVolume = useAppStore((s) => s.settings.ambientVolume);
  const ambientMix = useAppStore((s) => s.settings.ambientMix);
  const ambientPlaying = useAppStore((s) => s.settings.ambientPlaying);

  // Eagerly unlock Web Audio on the very first user interaction anywhere in the window
  useEffect(() => {
    const detachTyping = audioManager.attachUserGestureUnlock();
    const detachAmbient = ambientEngine.attachUserGestureUnlock();
    return () => {
      detachTyping();
      detachAmbient();
    };
  }, []);

  // The settings window has the editor window play its previews, so that one
  // window only ever uses Web Audio (sound-preview.ts says why).
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let disposed = false;
    listenForSoundPreviews()
      .then((stop) => {
        if (disposed) stop();
        else unlisten = stop;
      })
      .catch(() => {
        // Not in Tauri (a plain browser, tests): there is no settings window.
      });
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  // Headphones plugged in or out, another output chosen: move the sound there.
  useEffect(
    () =>
      onOutputDeviceChange(() => {
        audioManager.resetOutput();
        ambientEngine.resetOutput();
      }),
    [],
  );

  // Sync volumes
  useEffect(() => {
    audioManager.setTypingVolume(typingVolume);
  }, [typingVolume]);

  // The ambient mixer: the engine works out what changed and fades it.
  useEffect(() => {
    ambientEngine.apply({ playing: ambientPlaying, volume: ambientVolume, channels: ambientMix });
  }, [ambientMix, ambientPlaying, ambientVolume]);

  useEffect(
    () => () => {
      const { ambientMix: channels, ambientVolume: volume } = useAppStore.getState().settings;
      ambientEngine.apply({ playing: false, volume, channels });
    },
    [],
  );


  // Handle typing sound change (pre-load soundpack)
  useEffect(() => {
    void audioManager.loadTypingSound(typingSound);
  }, [typingSound]);

  // Listen to physical keypresses for instant zero-latency mechanical feedback.
  // Not gated on editor instance lifecycle so audio is immediately available on startup.
  useEffect(() => {
    if (typingSound === "none") return;

    const tracker = new KeyRepeatTracker();

    const handleKeyDown = (e: KeyboardEvent) => {
      const getModifierState = typeof e.getModifierState === "function" ? (k: string) => e.getModifierState(k) : undefined;
      const keyState = tracker.onKeyDown(e.code, e.repeat, performance.now(), getModifierState);
      // Suppress audio for OS-level auto-repeats while a key is held down
      if (keyState.isRepeat) return;

      audioManager.playTyping(e.code);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const getModifierState = typeof e.getModifierState === "function" ? (k: string) => e.getModifierState(k) : undefined;
      const keyUpResult = tracker.onKeyUp(e.code, getModifierState, performance.now());
      if (keyUpResult.playSound && keyUpResult.code) {
        audioManager.playTyping(keyUpResult.code);
      } else {
        // The release, if the press sounded. On macOS CapsLock's keyup that
        // turns it off is a press of its own, so it plays no release.
        audioManager.releaseTyping(e.code);
      }
    };

    const handleBlur = () => {
      tracker.onBlur();
    };

    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("keyup", handleKeyUp, true);
    window.addEventListener("blur", handleBlur);

    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("keyup", handleKeyUp, true);
      window.removeEventListener("blur", handleBlur);
    };
  }, [typingSound]);
}
