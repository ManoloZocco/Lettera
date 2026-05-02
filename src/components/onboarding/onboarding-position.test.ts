import { beforeEach, describe, expect, it } from "vitest";
import { useAppStore } from "@/stores/app-store";
import { centerPosition, positionForRect, runStepAction, type RectLike } from "./onboarding-utils";

function rect(input: { left: number; top: number; width: number; height: number }): RectLike {
  return {
    left: input.left,
    top: input.top,
    width: input.width,
    height: input.height,
    right: input.left + input.width,
    bottom: input.top + input.height,
  };
}

describe("onboarding card positioning", () => {
  it("centers the unanchored welcome card with pixel coordinates", () => {
    expect(centerPosition(420, 200, { width: 1200, height: 800 })).toEqual({
      top: 300,
      left: 390,
      placement: "center",
    });
  });

  it("uses the right side when an anchor has no vertical room", () => {
    expect(
      positionForRect(
        rect({ left: 120, top: 150, width: 80, height: 80 }),
        220,
        180,
        { width: 700, height: 360 },
      ),
    ).toEqual({
      top: 100,
      left: 214,
      placement: "right",
    });
  });

  it("keeps the card inside the viewport margin near the right edge", () => {
    expect(
      positionForRect(
        rect({ left: 760, top: 36, width: 32, height: 32 }),
        420,
        180,
        { width: 800, height: 600 },
      ),
    ).toEqual({
      top: 82,
      left: 368,
      placement: "bottom",
    });
  });
});

describe("onboarding step actions", () => {
  beforeEach(() => {
    useAppStore.getState().setCommandPaletteInitialQuery("");
    useAppStore.getState().setCommandPaletteVisible(false);
  });

  it("opens the command palette with an empty initial query", () => {
    useAppStore.getState().setCommandPaletteInitialQuery("settings");

    runStepAction("open-command-palette");

    expect(useAppStore.getState().commandPaletteVisible).toBe(true);
    expect(useAppStore.getState().commandPaletteInitialQuery).toBe("");
  });
});
