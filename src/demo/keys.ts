/**
 * Keyboard shortcuts as the visitor's keyboard shows them, drawn the way the
 * command palette draws them: ⌘K and ⇧⌘M on a Mac, Ctrl+K elsewhere. The
 * scenes' documents name them, and the demo shows them on screen when a
 * scene presses one. A shortcut is written for every platform: "Ctrl+K".
 */
import { displayShortcut } from "@/lib/keybindings";
import { browserPlatform } from "@/lib/platform";

const PLATFORM = typeof navigator === "undefined" ? "windows" : browserPlatform();

/** A shortcut as text. */
export function shortcut(combo: string): string {
  return displayShortcut(combo, PLATFORM);
}

/** A shortcut as key caps, one per key: ⇧ ⌘ M on a Mac, Ctrl Shift M elsewhere. */
export function keyCaps(combo: string): string[] {
  if (PLATFORM !== "macos") return combo.split("+");
  const drawn = shortcut(combo);
  const marks = /^[⌥⇧⌘]*/.exec(drawn)![0];
  return [...marks, drawn.slice(marks.length)];
}
