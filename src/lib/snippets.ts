/**
 * Snippet types and helpers.
 *
 * A snippet maps a trigger string (e.g. "--sig") to expanded text.
 * When the user types the trigger and presses Tab (or Space), the trigger
 * is replaced with the expanded content.
 */

export interface Snippet {
  /** Unique ID. */
  id: string;
  /** The trigger string (e.g. "--sig"). */
  trigger: string;
  /** The expanded text content (supports markdown). */
  content: string;
  /** User-facing label for the settings list. */
  label: string;
}

export type SnippetsList = Snippet[];

export const DEFAULT_SNIPPETS: SnippetsList = [];

export const MAX_SNIPPETS = 100;

/** Validates a trigger: non-empty, no whitespace, max 20 chars. */
export function isValidTrigger(trigger: string): boolean {
  return trigger.length > 0 && trigger.length <= 20 && !/\s/.test(trigger);
}

/** Checks if a trigger is unique within a snippets list (excluding a given ID). */
export function isTriggerUnique(
  trigger: string,
  snippets: SnippetsList,
  excludeId?: string,
): boolean {
  return !snippets.some((s) => s.trigger === trigger && s.id !== excludeId);
}

let nextId = 1;
export function generateSnippetId(): string {
  return `snippet-${Date.now()}-${nextId++}`;
}
