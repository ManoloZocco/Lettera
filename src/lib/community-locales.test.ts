import { describe, expect, it, vi } from "vitest";

vi.mock("@/i18n", () => ({ default: { addResourceBundle: vi.fn(), language: "it", changeLanguage: vi.fn() } }));
vi.mock("@/lib/tauri", () => ({
  readDirectory: vi.fn(),
  readFile: vi.fn(),
  writeFile: vi.fn(),
  createDirectory: vi.fn(),
}));

import { resolveLocalesDir } from "./community-locales";

describe("resolveLocalesDir", () => {
  it("reads from the vault's .lettera folder when a vault is configured", () => {
    expect(resolveLocalesDir("/Users/ada/Vault", "/config/lettera")).toBe(
      "/Users/ada/Vault/.lettera/locales",
    );
  });

  it("falls back to the app config dir with no vault", () => {
    expect(resolveLocalesDir("", "/config/lettera")).toBe("/config/lettera/locales");
  });

  it("treats a blank vault path as no vault", () => {
    expect(resolveLocalesDir("   ", "/config/lettera")).toBe("/config/lettera/locales");
  });

  it("never points at the retired cloud sync folder", () => {
    expect(resolveLocalesDir("", "/config/lettera")).not.toContain("Dropbox");
  });
});
