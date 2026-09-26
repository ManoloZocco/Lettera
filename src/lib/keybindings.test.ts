import { describe, it, expect } from "vitest";
import { eventToKeyCombo, isHandledByNativeMenu } from "./keybindings";

function key(init: KeyboardEventInit): KeyboardEvent {
  return new KeyboardEvent("keydown", init);
}

describe("eventToKeyCombo", () => {
  it("reads the physical key under Option, where macOS rewrites the character", () => {
    expect(eventToKeyCombo(key({ key: "†", code: "KeyT", metaKey: true, altKey: true }))).toBe("Mod+Alt+T");
    expect(eventToKeyCombo(key({ key: "¡", code: "Digit1", metaKey: true, altKey: true }))).toBe("Mod+Alt+1");
  });

  it("keeps the layout character without Alt", () => {
    // AZERTY: the key labelled A sits where QWERTY has Q.
    expect(eventToKeyCombo(key({ key: "a", code: "KeyQ", ctrlKey: true }))).toBe("Mod+A");
  });
});

describe("isHandledByNativeMenu", () => {
  it("leaves default Alt combos and undo/redo/new to the menu", () => {
    expect(isHandledByNativeMenu("format.h1", "Mod+Alt+1")).toBe(true);
    expect(isHandledByNativeMenu("mode.typewriter", "Mod+Alt+T")).toBe(true);
    expect(isHandledByNativeMenu("edit.undo", "Mod+Z")).toBe(true);
  });

  it("keeps remapped combos and Save in the JS layer", () => {
    expect(isHandledByNativeMenu("format.h1", "Mod+Shift+1")).toBe(false);
    expect(isHandledByNativeMenu("file.save", "Mod+S")).toBe(false);
    expect(isHandledByNativeMenu("format.bold", "Mod+B")).toBe(false);
  });
});
