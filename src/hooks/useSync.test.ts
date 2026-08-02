import { describe, expect, it } from "vitest";
import { shouldRunLegacyImport } from "./useSync";

describe("shouldRunLegacyImport", () => {
  it("runs once when a legacy sync folder is still configured", () => {
    expect(shouldRunLegacyImport("/cloud/Lettera", false, true)).toBe(true);
  });

  it("does not run again once migrated", () => {
    expect(shouldRunLegacyImport("/cloud/Lettera", true, true)).toBe(false);
  });

  it("does not run without a legacy folder", () => {
    expect(shouldRunLegacyImport("", false, true)).toBe(false);
  });

  it("waits for local config to be loaded", () => {
    expect(shouldRunLegacyImport("/cloud/Lettera", false, false)).toBe(false);
  });
});
