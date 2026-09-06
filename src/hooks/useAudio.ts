import { useEffect } from "react";
import type { Transaction } from "@tiptap/pm/state";
import { ReplaceAroundStep, ReplaceStep } from "@tiptap/pm/transform";
import { useAppStore } from "@/stores/app-store";
import { audioManager } from "@/lib/audio";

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
 * Tracks physical key down/up states to distinguish initial mechanical key strikes
 * from typematic OS auto-repeats (both via `e.repeat` and active `pressedKeys` set).
 */
export class KeyRepeatTracker {
  private pressedKeys = new Set<string>();
  private lastKey: KeyStrokeState | null = null;

  onKeyDown(code: string, repeat: boolean, now: number): KeyStrokeState {
    const isRepeat = repeat || this.pressedKeys.has(code);
    this.pressedKeys.add(code);
    this.lastKey = { code, at: now, isRepeat };
    return this.lastKey;
  }

  onKeyUp(code: string): void {
    this.pressedKeys.delete(code);
    if (this.lastKey?.code === code) {
      this.lastKey = null;
    }
  }

  onBlur(): void {
    this.pressedKeys.clear();
    this.lastKey = null;
  }

  getLastKey(): KeyStrokeState | null {
    return this.lastKey;
  }
}

export function useAudio() {
  const editor = useAppStore((s) => s.editor);
  const { 
    typingSound, 
    ambientSound, 
    typingVolume, 
    ambientVolume 
  } = useAppStore((s) => s.settings);

  // Sync volumes
  useEffect(() => {
    audioManager.setTypingVolume(typingVolume);
  }, [typingVolume]);

  useEffect(() => {
    audioManager.setAmbientVolume(ambientVolume);
  }, [ambientVolume]);

  // Handle ambient sound change
  useEffect(() => {
    audioManager.startAmbient(ambientSound);
    return () => audioManager.stopAmbient();
  }, [ambientSound]);

  // Handle typing sound change (pre-load)
  useEffect(() => {
    audioManager.loadTypingSound(typingSound);
  }, [typingSound]);

  // Listen to editor keypresses
  useEffect(() => {
    if (!editor || typingSound === "none") return;

    const tracker = new KeyRepeatTracker();

    const handleKeyDown = (e: KeyboardEvent) => {
      tracker.onKeyDown(e.code, e.repeat, performance.now());
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      tracker.onKeyUp(e.code);
    };

    const handleBlur = () => {
      tracker.onBlur();
    };

    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("keyup", handleKeyUp, true);
    window.addEventListener("blur", handleBlur);

    const handleTransaction = ({ transaction }: { transaction: Transaction }) => {
      if (!isTypingTransaction(transaction)) return;
      const decision = shouldPlayTypingSound(tracker.getLastKey(), performance.now());
      if (!decision.play) return;
      audioManager.playTyping(decision.code);
    };

    editor.on("transaction", handleTransaction);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("keyup", handleKeyUp, true);
      window.removeEventListener("blur", handleBlur);
      editor.off("transaction", handleTransaction);
    };
  }, [editor, typingSound]);
}
