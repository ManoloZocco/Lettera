import { describe, it, expect } from "vitest";
import { mapCodeToKey } from "./audio-mapping";

describe("audio-mapping: mapCodeToKey", () => {
  it("maps alphabetical key codes to lowercase letters", () => {
    expect(mapCodeToKey("KeyA")).toBe("a");
    expect(mapCodeToKey("KeyB")).toBe("b");
    expect(mapCodeToKey("KeyZ")).toBe("z");
  });

  it("maps digit codes to number strings", () => {
    expect(mapCodeToKey("Digit1")).toBe("1");
    expect(mapCodeToKey("Digit9")).toBe("9");
    expect(mapCodeToKey("Digit0")).toBe("0");
  });

  it("maps whitespace and common editing controls", () => {
    expect(mapCodeToKey("Space")).toBe("space");
    expect(mapCodeToKey("Enter")).toBe("enter");
    expect(mapCodeToKey("NumpadEnter")).toBe("enter");
    expect(mapCodeToKey("Backspace")).toBe("del");
    expect(mapCodeToKey("Delete")).toBe("del");
    expect(mapCodeToKey("Tab")).toBe("tab");
    expect(mapCodeToKey("Escape")).toBe("esc");
    expect(mapCodeToKey("CapsLock")).toBe("capsLock");
  });

  it("maps navigation arrow keys", () => {
    expect(mapCodeToKey("ArrowLeft")).toBe("arrLeft");
    expect(mapCodeToKey("ArrowRight")).toBe("arrRight");
    expect(mapCodeToKey("ArrowUp")).toBe("arrUp");
    expect(mapCodeToKey("ArrowDown")).toBe("arrDown");
  });

  it("maps punctuation and symbols", () => {
    expect(mapCodeToKey("Minus")).toBe("-");
    expect(mapCodeToKey("Equal")).toBe("=");
    expect(mapCodeToKey("BracketLeft")).toBe("[");
    expect(mapCodeToKey("BracketRight")).toBe("]");
    expect(mapCodeToKey("Semicolon")).toBe(";");
    expect(mapCodeToKey("Quote")).toBe("'");
    expect(mapCodeToKey("Comma")).toBe(",");
    expect(mapCodeToKey("Period")).toBe(".");
    expect(mapCodeToKey("Slash")).toBe("/");
    expect(mapCodeToKey("Backslash")).toBe("\\");
    expect(mapCodeToKey("IntlBackslash")).toBe("intlBackslash");
    expect(mapCodeToKey("Backquote")).toBe("`");
  });

  it("maps modifier keys", () => {
    expect(mapCodeToKey("ShiftLeft")).toBe("shiftLeft");
    expect(mapCodeToKey("ShiftRight")).toBe("shiftRight");
    expect(mapCodeToKey("ControlLeft")).toBe("ctrlLeft");
    expect(mapCodeToKey("ControlRight")).toBe("ctrlLeft");
    expect(mapCodeToKey("AltLeft")).toBe("optionLeft");
    expect(mapCodeToKey("AltRight")).toBe("optionRight");
    expect(mapCodeToKey("MetaLeft")).toBe("command");
    expect(mapCodeToKey("MetaRight")).toBe("command");
    expect(mapCodeToKey("Fn")).toBe("fn");
  });

  it("maps function keys", () => {
    expect(mapCodeToKey("F1")).toBe("f1");
    expect(mapCodeToKey("F12")).toBe("f12");
  });

  it("returns null for unknown or unmapped codes", () => {
    expect(mapCodeToKey("UnknownKey123")).toBeNull();
    expect(mapCodeToKey("")).toBeNull();
  });
});
