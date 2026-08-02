import { describe, expect, it } from "vitest";
import { isInsideVault, normalizeVaultPath, toVaultRelativePath } from "./vault";
import { NEW_FILE } from "./path-utils";

describe("normalizeVaultPath", () => {
  it("converts backslashes to forward slashes", () => {
    expect(normalizeVaultPath("C:\\Users\\me\\Vault")).toBe("C:/Users/me/Vault");
  });

  it("drops trailing separators", () => {
    expect(normalizeVaultPath("/home/me/Vault/")).toBe("/home/me/Vault");
  });

  it("keeps the root slash", () => {
    expect(normalizeVaultPath("/")).toBe("/");
  });
});

describe("isInsideVault", () => {
  it("accepts a direct child", () => {
    expect(isInsideVault("/home/me/Vault", "/home/me/Vault/uno.md", false)).toBe(true);
  });

  it("accepts a nested child", () => {
    expect(isInsideVault("/home/me/Vault", "/home/me/Vault/capitoli/uno.md", false)).toBe(true);
  });

  it("rejects a sibling folder with a shared prefix", () => {
    expect(isInsideVault("/home/me/Vault", "/home/me/Vault2/uno.md", false)).toBe(false);
  });

  it("rejects the vault folder itself", () => {
    expect(isInsideVault("/home/me/Vault", "/home/me/Vault", false)).toBe(false);
  });

  it("rejects everything when no vault is configured", () => {
    expect(isInsideVault("", "/home/me/Vault/uno.md", false)).toBe(false);
  });

  it("rejects the unsaved-file sentinel", () => {
    expect(isInsideVault("/home/me/Vault", NEW_FILE, false)).toBe(false);
  });

  it("matches case-insensitively when asked", () => {
    expect(isInsideVault("/Home/Me/Vault", "/home/me/vault/uno.md", true)).toBe(true);
  });

  it("stays case-sensitive when not asked", () => {
    expect(isInsideVault("/Home/Me/Vault", "/home/me/vault/uno.md", false)).toBe(false);
  });

  it("handles Windows separators on both sides", () => {
    expect(isInsideVault("C:\\Vault", "C:\\Vault\\capitoli\\uno.md", true)).toBe(true);
  });
});

describe("toVaultRelativePath", () => {
  it("returns the path relative to the vault, with forward slashes", () => {
    expect(toVaultRelativePath("/home/me/Vault", "/home/me/Vault/capitoli/uno.md", false))
      .toBe("capitoli/uno.md");
  });

  it("preserves the original casing of the file path", () => {
    expect(toVaultRelativePath("/home/me/vault", "/home/me/Vault/Capitoli/Uno.md", true))
      .toBe("Capitoli/Uno.md");
  });

  it("returns null for a file outside the vault", () => {
    expect(toVaultRelativePath("/home/me/Vault", "/tmp/uno.md", false)).toBeNull();
  });

  it("returns null when no vault is configured", () => {
    expect(toVaultRelativePath("", "/home/me/Vault/uno.md", false)).toBeNull();
  });
});
