/**
 * Maps standard browser `KeyboardEvent.code` values to Thock / Mechvibes soundpack key identifiers.
 */

const STATIC_CODE_MAP: Record<string, string> = {
  // Whitespace and editing controls
  Space: "space",
  Enter: "enter",
  NumpadEnter: "enter",
  Backspace: "del",
  Delete: "del",
  Tab: "tab",
  Escape: "esc",
  CapsLock: "capsLock",

  // Navigation
  ArrowLeft: "arrLeft",
  ArrowRight: "arrRight",
  ArrowUp: "arrUp",
  ArrowDown: "arrDown",
  Home: "home",
  End: "end",
  PageUp: "pgUp",
  PageDown: "pgDn",

  // Modifiers
  ShiftLeft: "shiftLeft",
  ShiftRight: "shiftRight",
  ControlLeft: "ctrlLeft",
  ControlRight: "ctrlLeft",
  AltLeft: "optionLeft",
  AltRight: "optionRight",
  MetaLeft: "command",
  MetaRight: "command",
  Fn: "fn",

  // Punctuation and symbols
  Minus: "-",
  Equal: "=",
  BracketLeft: "[",
  BracketRight: "]",
  Semicolon: ";",
  Quote: "'",
  Comma: ",",
  Period: ".",
  Slash: "/",
  Backslash: "\\",
  IntlBackslash: "intlBackslash",
  Backquote: "`",
};

/**
 * Resolves a physical `KeyboardEvent.code` to the soundpack key name.
 * Returns null if the code is not recognized or not mapped.
 */
export function mapCodeToKey(code: string | null | undefined): string | null {
  if (!code) return null;

  // Direct lookup
  if (STATIC_CODE_MAP[code]) {
    return STATIC_CODE_MAP[code];
  }

  // Alphabetical: KeyA -> "a", KeyB -> "b", ...
  if (code.startsWith("Key") && code.length === 4) {
    return code.charAt(3).toLowerCase();
  }

  // Digits: Digit0 -> "0", Digit1 -> "1", ...
  if (code.startsWith("Digit") && code.length === 6) {
    return code.charAt(5);
  }

  // Function keys: F1 -> "f1", F12 -> "f12"
  if (/^F\d{1,2}$/.test(code)) {
    return code.toLowerCase();
  }

  return null;
}
