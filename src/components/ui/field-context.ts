import { createContext, useContext } from "react";

/**
 * Ties a control to the label and description of the row that holds it, so a
 * switch or a group is announced with its name instead of as a bare button.
 * The settings rows provide it; `Toggle` and `SegmentedControl` read it.
 */
export const FieldContext = createContext<{ labelId: string; descriptionId?: string } | null>(null);

export function useField() {
  return useContext(FieldContext);
}
