import { describe, expect, it } from "vitest";
import { isGuestFile } from "./vault-selectors";
import { NEW_FILE } from "./path-utils";

describe("isGuestFile", () => {
  it("is false when no vault is configured", () => {
    expect(isGuestFile("", "/tmp/uno.md", false)).toBe(false);
  });

  it("is false for a file inside the vault", () => {
    expect(isGuestFile("/home/me/Vault", "/home/me/Vault/uno.md", false)).toBe(false);
  });

  it("is true for a file outside the vault", () => {
    expect(isGuestFile("/home/me/Vault", "/tmp/uno.md", false)).toBe(true);
  });

  it("is false for an unsaved tab", () => {
    expect(isGuestFile("/home/me/Vault", NEW_FILE, false)).toBe(false);
  });
});
