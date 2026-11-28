import { describe, expect, it } from "vitest";
import { Schema } from "@tiptap/pm/model";
import { EditorState, TextSelection } from "@tiptap/pm/state";
import { isTypingTransaction, KeyRepeatTracker, shouldPlayTypingSound } from "./useAudio";

const schema = new Schema({
  nodes: {
    doc: { content: "paragraph+" },
    paragraph: { content: "text*", toDOM: () => ["p", 0] },
    text: {},
  },
  marks: {
    strong: { toDOM: () => ["strong", 0] },
  },
});

function stateWith(text: string): EditorState {
  return EditorState.create({
    doc: schema.node("doc", null, [schema.node("paragraph", null, text ? [schema.text(text)] : [])]),
  });
}

describe("isTypingTransaction", () => {
  it("is true when a character is inserted", () => {
    const state = stateWith("ciao");
    const tr = state.tr.insertText("!", 5);
    expect(isTypingTransaction(tr)).toBe(true);
  });

  it("is true when text is deleted", () => {
    const state = stateWith("ciao");
    const tr = state.tr.delete(4, 5);
    expect(isTypingTransaction(tr)).toBe(true);
  });

  it("is false for a selection-only change", () => {
    const state = stateWith("ciao");
    const tr = state.tr.setSelection(TextSelection.create(state.doc, 1, 3));
    expect(isTypingTransaction(tr)).toBe(false);
  });

  it("is false when only a mark is applied", () => {
    const state = stateWith("ciao");
    const tr = state.tr.addMark(1, 5, schema.marks.strong!.create());
    expect(isTypingTransaction(tr)).toBe(false);
  });

  it("is false when the transaction is flagged preventAudio", () => {
    const state = stateWith("ciao");
    const tr = state.tr.insertText("!", 5).setMeta("preventAudio", true);
    expect(isTypingTransaction(tr)).toBe(false);
  });
});

describe("KeyRepeatTracker and shouldPlayTypingSound", () => {
  it("plays sound for initial physical key press", () => {
    const tracker = new KeyRepeatTracker();
    tracker.onKeyDown("Backspace", false, 100);

    const decision = shouldPlayTypingSound(tracker.getLastKey(), 102);
    expect(decision.play).toBe(true);
    expect(decision.code).toBe("Backspace");
  });

  it("suppresses sound when key is held down (auto-repeat with e.repeat=true)", () => {
    const tracker = new KeyRepeatTracker();
    tracker.onKeyDown("Backspace", false, 100);

    // Auto-repeat event 30ms later
    tracker.onKeyDown("Backspace", true, 130);

    const decision = shouldPlayTypingSound(tracker.getLastKey(), 132);
    expect(decision.play).toBe(false);
  });

  it("suppresses sound when key is held down even if e.repeat is false (defense-in-depth via pressedKeys)", () => {
    const tracker = new KeyRepeatTracker();
    tracker.onKeyDown("Backspace", false, 100);

    // Key has not been released with keyup yet, so next keydown without keyup is a hold repeat
    tracker.onKeyDown("Backspace", false, 140);

    const decision = shouldPlayTypingSound(tracker.getLastKey(), 142);
    expect(decision.play).toBe(false);
  });

  it("plays sound again after key is released and pressed anew", () => {
    const tracker = new KeyRepeatTracker();
    tracker.onKeyDown("Backspace", false, 100);
    tracker.onKeyUp("Backspace");

    // Second independent key press
    tracker.onKeyDown("Backspace", false, 250);
    const decision = shouldPlayTypingSound(tracker.getLastKey(), 252);
    expect(decision.play).toBe(true);
    expect(decision.code).toBe("Backspace");
  });

  it("forgets the keys pressed with ⌘ when ⌘ comes up, since macOS never sends their keyup", () => {
    const tracker = new KeyRepeatTracker();
    tracker.onKeyDown("MetaLeft", false, 100);
    tracker.onKeyDown("KeyS", false, 150);
    tracker.onKeyUp("MetaLeft");
    // The next S is a new press, not a held key, and sounds.
    expect(tracker.onKeyDown("KeyS", false, 900).isRepeat).toBe(false);
  });

  it("plays sound for CapsLock both on activation (keydown) and deactivation (keyup on macOS)", () => {
    const tracker = new KeyRepeatTracker();

    // 1. Press CapsLock to turn ON (macOS WebKit sends keydown with CapsLock: true)
    const state1 = tracker.onKeyDown("CapsLock", false, 100, (k) => k === "CapsLock");
    expect(state1.isRepeat).toBe(false);
    expect(shouldPlayTypingSound(state1, 102).play).toBe(true);

    // User types other keys while CapsLock is active
    tracker.onKeyDown("KeyA", false, 200, (k) => k === "CapsLock");
    tracker.onKeyUp("KeyA", (k) => k === "CapsLock");

    // 2. Press CapsLock to turn OFF (macOS WebKit sends ONLY keyup with CapsLock: false, NO keydown)
    const keyUpResult = tracker.onKeyUp("CapsLock", () => false, 300);
    expect(keyUpResult.playSound).toBe(true);
    expect(keyUpResult.code).toBe("CapsLock");

    // 3. Press CapsLock again to turn ON
    const state3 = tracker.onKeyDown("CapsLock", false, 500, (k) => k === "CapsLock");
    expect(state3.isRepeat).toBe(false);
    expect(shouldPlayTypingSound(state3, 502).play).toBe(true);
  });

  it("does not play duplicate sound on keyup when turning OFF on platforms where keydown already fired", () => {
    const tracker = new KeyRepeatTracker();

    // Turning OFF on Windows/Linux: keydown fires with CapsLock: false, then keyup fires with CapsLock: false
    const downState = tracker.onKeyDown("CapsLock", false, 100, () => false);
    expect(downState.isRepeat).toBe(false);
    expect(shouldPlayTypingSound(downState, 102).play).toBe(true);

    // Key release (keyup) should NOT play sound because keydown already handled it
    const keyUpResult = tracker.onKeyUp("CapsLock", () => false, 150);
    expect(keyUpResult.playSound).toBe(false);
  });

  it("plays sound when deactivating CapsLock if app started with CapsLock already ON", () => {
    const tracker = new KeyRepeatTracker();

    // Initial state: user turns CapsLock OFF (macOS sends keyup with CapsLock: false)
    const keyUpResult = tracker.onKeyUp("CapsLock", () => false, 100);
    expect(keyUpResult.playSound).toBe(true);
    expect(keyUpResult.code).toBe("CapsLock");

    // Extraneous keyup when already OFF should not play sound
    const secondKeyUp = tracker.onKeyUp("CapsLock", () => false, 200);
    expect(secondKeyUp.playSound).toBe(false);
  });

  it("always allows modifier keys to play on press", () => {
    const tracker = new KeyRepeatTracker();
    const modifiers = ["ShiftLeft", "ShiftRight", "MetaLeft", "MetaRight", "AltLeft", "ControlLeft", "Fn"];

    for (const [i, mod] of modifiers.entries()) {
      const state = tracker.onKeyDown(mod, false, 100 + i * 50);
      expect(state.isRepeat).toBe(false);
      expect(shouldPlayTypingSound(state, 102 + i * 50).play).toBe(true);
    }
  });
});
