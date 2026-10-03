import { describe, expect, it } from "vitest";
import { anchorAbove } from "./anchor";

const rect = (left: number, right: number, top = 700) => ({ left, right, top });
const viewport = { width: 1000, height: 800 };

describe("anchorAbove", () => {
  it("opens a panel above its button with a gap", () => {
    expect(anchorAbove(rect(400, 480), 224, viewport, "left")).toEqual({ bottom: 108, left: 400 });
  });

  it("aligns to the button's right edge when asked", () => {
    expect(anchorAbove(rect(400, 480), 320, viewport, "right")).toEqual({ bottom: 108, left: 160 });
  });

  it("never lets the panel leave the screen on either side", () => {
    expect(anchorAbove(rect(900, 980), 224, viewport, "left").left).toBe(1000 - 224 - 8);
    expect(anchorAbove(rect(20, 80), 320, viewport, "right").left).toBe(8);
  });

  it("keeps a panel wider than the screen at the left margin", () => {
    expect(anchorAbove(rect(20, 80), 2000, viewport, "left").left).toBe(8);
  });
});
