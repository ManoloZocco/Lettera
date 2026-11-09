import { beforeEach, describe, expect, it } from "vitest";
import { useCursorStore } from "./cursor-store";

beforeEach(() => useCursorStore.setState(useCursorStore.getInitialState()));

describe("cursor store", () => {
  it("keeps the same state when the position does not change", () => {
    const before = useCursorStore.getState().positions;
    useCursorStore.getState().setPaneCursorPosition(0, { line: 1, col: 1 });
    expect(useCursorStore.getState().positions).toBe(before);
    useCursorStore.getState().setPaneCursorPosition(1, { line: 2, col: 5 });
    expect(useCursorStore.getState().positions).toEqual([{ line: 1, col: 1 }, { line: 2, col: 5 }]);
  });
});
