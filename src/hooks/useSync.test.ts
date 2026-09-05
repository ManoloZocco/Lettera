import { describe, expect, it } from "vitest";
import { shouldRunLegacyImport, stripMachineLocalSettings } from "./useSync";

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

describe("stripMachineLocalSettings", () => {
  it("drops the machine-local keys from an incoming cloud payload", () => {
    const incoming = {
      theme: "dark",
      syncFolder: "/other-device/Dropbox/Lettera",
      syncFolderMigrated: false,
      syncPromptDismissed: true,
    };
    expect(stripMachineLocalSettings(incoming)).toEqual({ theme: "dark" });
  });

  it("keeps everything else untouched", () => {
    const incoming = { language: "de", fontSize: 18 };
    expect(stripMachineLocalSettings(incoming)).toEqual(incoming);
  });

  /// The vault path is this machine's own: a copy from the cloud file would
  /// point the import at a folder that belongs to another device.
  it("drops the vault path and the config sede as well", () => {
    const incoming = { language: "de", vaultFolder: "/vault", configLocation: "vault" };
    expect(stripMachineLocalSettings(incoming)).toEqual({ language: "de" });
  });

  it("does not mutate the input", () => {
    const incoming = { syncFolder: "/cloud", theme: "light" };
    stripMachineLocalSettings(incoming);
    expect(incoming.syncFolder).toBe("/cloud");
  });
});
