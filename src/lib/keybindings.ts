/**
 * Keybindings: action registry, defaults, key combo utilities.
 *
 * An "action" is a named operation (e.g. "file.save") that the user can
 * trigger via a keyboard shortcut. The default key combo can be overridden
 * per-user via keybindings.json.
 */

// ── Types ─────────────────────────────────────────────────

/** Canonical action IDs — union for type safety. */
export type ActionId =
  // File
  | "file.new"
  | "file.save"
  | "file.closeTab"
  // Edit
  | "edit.undo"
  | "edit.redo"
  | "edit.find"
  | "edit.findReplace"
  | "edit.duplicateSelection"
  // Format
  | "format.bold"
  | "format.italic"
  | "format.underline"
  | "format.strikethrough"
  | "format.code"
  | "format.highlight"
  // Headings
  | "format.h1"
  | "format.h2"
  | "format.h3"
  // View
  | "view.toggleSidebar"
  | "view.commandPalette"
  | "view.shortcuts"
  // Writing modes
  | "mode.typewriter"
  | "mode.focus"
  | "mode.distractionFree";

export interface ActionDefinition {
  id: ActionId;
  label: string;
  group: string;
  /** Key combo string using "Mod" for Ctrl/Cmd, e.g. "Mod+S" */
  defaultKey: string;
}

/** User keybindings map: action ID → key combo string. */
export type KeybindingsMap = Partial<Record<ActionId, string>>;

// ── Action Registry ───────────────────────────────────────

export const ACTION_GROUPS = [
  "File",
  "Edit",
  "Format",
  "Headings",
  "View",
  "Writing Modes",
] as const;

export const ACTIONS: ActionDefinition[] = [
  // File
  { id: "file.new",      label: "New document",  group: "File", defaultKey: "Mod+N" },
  { id: "file.save",     label: "Save",          group: "File", defaultKey: "Mod+S" },
  { id: "file.closeTab", label: "Close tab",     group: "File", defaultKey: "Mod+W" },
  // Edit
  { id: "edit.undo",              label: "Undo",                group: "Edit", defaultKey: "Mod+Z" },
  { id: "edit.redo",              label: "Redo",                group: "Edit", defaultKey: "Mod+Shift+Z" },
  { id: "edit.find",              label: "Find",                group: "Edit", defaultKey: "Mod+F" },
  { id: "edit.findReplace",       label: "Find & Replace",      group: "Edit", defaultKey: "Mod+H" },
  { id: "edit.duplicateSelection", label: "Duplicate selection", group: "Edit", defaultKey: "Mod+Shift+D" },
  // Format
  { id: "format.bold",          label: "Bold",          group: "Format", defaultKey: "Mod+B" },
  { id: "format.italic",        label: "Italic",        group: "Format", defaultKey: "Mod+I" },
  { id: "format.underline",     label: "Underline",     group: "Format", defaultKey: "Mod+U" },
  { id: "format.strikethrough", label: "Strikethrough", group: "Format", defaultKey: "Mod+Shift+S" },
  { id: "format.code",          label: "Inline code",   group: "Format", defaultKey: "Mod+E" },
  { id: "format.highlight",     label: "Highlight",     group: "Format", defaultKey: "Mod+Shift+H" },
  // Headings
  { id: "format.h1", label: "Heading 1", group: "Headings", defaultKey: "Mod+Alt+1" },
  { id: "format.h2", label: "Heading 2", group: "Headings", defaultKey: "Mod+Alt+2" },
  { id: "format.h3", label: "Heading 3", group: "Headings", defaultKey: "Mod+Alt+3" },
  // View
  { id: "view.toggleSidebar",  label: "Toggle sidebar",     group: "View", defaultKey: "Mod+\\" },
  { id: "view.commandPalette", label: "Command palette",    group: "View", defaultKey: "Mod+K" },
  { id: "view.shortcuts",      label: "Keyboard shortcuts", group: "View", defaultKey: "Mod+/" },
  // Writing Modes
  { id: "mode.typewriter",      label: "Typewriter mode",       group: "Writing Modes", defaultKey: "" },
  { id: "mode.focus",           label: "Focus mode",            group: "Writing Modes", defaultKey: "" },
  { id: "mode.distractionFree", label: "Distraction-free mode", group: "Writing Modes", defaultKey: "" },
];

const ACTIONS_MAP = new Map(ACTIONS.map((a) => [a.id, a]));

export function getAction(id: ActionId): ActionDefinition | undefined {
  return ACTIONS_MAP.get(id);
}

/** Returns the full keybindings map, filling in defaults for any missing action. */
export function resolveKeybindings(overrides: KeybindingsMap): Record<ActionId, string> {
  const result = {} as Record<ActionId, string>;
  for (const action of ACTIONS) {
    result[action.id] = overrides[action.id] ?? action.defaultKey;
  }
  return result;
}

// ── Key combo utilities ───────────────────────────────────

/**
 * Converts a stored key combo (e.g. "Mod+Shift+S") to a platform-specific
 * display string (e.g. "Ctrl+Shift+S" on Windows/Linux, "Cmd+Shift+S" on macOS).
 */
export function formatKeyCombo(combo: string, platform: string): string {
  if (!combo) return "";
  const modLabel = platform === "macos" ? "Cmd" : "Ctrl";
  return combo.replace(/Mod/g, modLabel);
}

/**
 * Converts a KeyboardEvent into a normalized key combo string using "Mod".
 * Returns null for bare modifier keys (Shift, Control, Alt, Meta).
 */
export function eventToKeyCombo(e: KeyboardEvent): string | null {
  const key = e.key;

  // Ignore bare modifier keys
  if (["Shift", "Control", "Alt", "Meta"].includes(key)) return null;

  const parts: string[] = [];
  if (e.ctrlKey || e.metaKey) parts.push("Mod");
  if (e.shiftKey) parts.push("Shift");
  if (e.altKey) parts.push("Alt");

  // Normalize key names
  let normalizedKey = key;
  if (key === " ") normalizedKey = "Space";
  else if (key.length === 1) normalizedKey = key.toUpperCase();

  // Don't allow a combo that is just a letter with no modifier
  if (parts.length === 0 && normalizedKey.length === 1) return null;

  parts.push(normalizedKey);
  return parts.join("+");
}

/**
 * Checks if a KeyboardEvent matches a stored key combo string.
 */
export function matchesKeyCombo(e: KeyboardEvent, combo: string): boolean {
  if (!combo) return false;
  return eventToKeyCombo(e) === combo;
}

/**
 * Finds which action (if any) is bound to a given key combo.
 */
export function findConflict(
  combo: string,
  keybindings: Record<ActionId, string>,
  excludeAction?: ActionId,
): ActionId | null {
  for (const [actionId, bound] of Object.entries(keybindings)) {
    if (actionId === excludeAction) continue;
    if (bound === combo) return actionId as ActionId;
  }
  return null;
}
