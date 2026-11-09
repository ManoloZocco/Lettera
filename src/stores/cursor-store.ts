import { create } from "zustand";

export type PaneCursorPosition = { line: number; col: number };

interface CursorStore {
  /** Line and column of the cursor in each pane, as the status bars show them. */
  positions: [PaneCursorPosition, PaneCursorPosition];
  setPaneCursorPosition: (paneIndex: 0 | 1, position: PaneCursorPosition) => void;
}

/**
 * The cursor position changes on every keystroke. Kept out of the app store,
 * where each change would re-run every selector of every subscribed
 * component; here only the status bars listen.
 */
export const useCursorStore = create<CursorStore>()((set) => ({
  positions: [
    { line: 1, col: 1 },
    { line: 1, col: 1 },
  ],
  setPaneCursorPosition: (paneIndex, position) => {
    set((state) => {
      const current = state.positions[paneIndex];
      if (current.line === position.line && current.col === position.col) return state;
      const positions = [...state.positions] as CursorStore["positions"];
      positions[paneIndex] = position;
      return { positions };
    });
  },
}));
