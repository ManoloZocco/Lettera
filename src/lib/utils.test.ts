import { describe, expect, it } from "vitest";
import { cn } from "./utils";

describe("cn", () => {
  it("keeps the caption size next to a text colour", () => {
    expect(cn("text-caption", "text-muted-foreground")).toBe("text-caption text-muted-foreground");
    expect(cn("text-muted-foreground", "text-caption")).toBe("text-muted-foreground text-caption");
  });

  it("still lets a later size replace an earlier one", () => {
    expect(cn("text-caption", "text-xs")).toBe("text-xs");
    expect(cn("text-xs", "text-caption")).toBe("text-caption");
  });

  it("keeps the layer utilities that read a custom property", () => {
    expect(cn("z-(--z-popover)", "rounded-md")).toBe("z-(--z-popover) rounded-md");
  });
});
