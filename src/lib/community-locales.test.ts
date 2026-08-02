import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/i18n", () => ({ default: { addResourceBundle: vi.fn(), language: "it", changeLanguage: vi.fn() } }));
vi.mock("@/lib/tauri", () => ({
  readDirectory: vi.fn(),
  readFile: vi.fn(),
  writeFile: vi.fn(),
  createDirectory: vi.fn(),
}));

import i18n from "@/i18n";
import { createDirectory, readDirectory, readFile, writeFile } from "@/lib/tauri";
import {
  copyLegacyLocales,
  loadCommunityLocales,
  resolveLocalesDir,
  resolveLocalesDirs,
} from "./community-locales";

const mockReadDirectory = vi.mocked(readDirectory);
const mockReadFile = vi.mocked(readFile);
const mockWriteFile = vi.mocked(writeFile);
const mockCreateDirectory = vi.mocked(createDirectory);

/** Minimal directory entry shaped like the one `readDirectory` returns. */
function file(name: string) {
  return { name, isDirectory: false } as unknown as Awaited<
    ReturnType<typeof readDirectory>
  >[number];
}

beforeEach(() => {
  vi.clearAllMocks();
  mockCreateDirectory.mockResolvedValue(undefined as never);
  mockWriteFile.mockResolvedValue(undefined as never);
});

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
});

describe("resolveLocalesDirs", () => {
  it("reads only the config dir when there is no vault", () => {
    expect(resolveLocalesDirs("", "/config/lettera")).toEqual([
      "/config/lettera/locales",
    ]);
  });

  it("layers the vault on top of the config dir so vault bundles win", () => {
    expect(resolveLocalesDirs("/Users/ada/Vault", "/config/lettera")).toEqual([
      "/config/lettera/locales",
      "/Users/ada/Vault/.lettera/locales",
    ]);
  });
});

describe("copyLegacyLocales", () => {
  it("returns 0 when the source folder does not exist", async () => {
    mockReadDirectory.mockRejectedValueOnce(new Error("ENOENT"));

    expect(await copyLegacyLocales("/cloud", "/config/lettera/locales")).toBe(0);
    expect(mockWriteFile).not.toHaveBeenCalled();
  });

  it("returns 0 when the source folder holds no JSON bundles", async () => {
    mockReadDirectory.mockResolvedValueOnce([file("readme.txt")]);

    expect(await copyLegacyLocales("/cloud", "/config/lettera/locales")).toBe(0);
    expect(mockCreateDirectory).not.toHaveBeenCalled();
    expect(mockWriteFile).not.toHaveBeenCalled();
  });

  it("copies bundles into the target folder", async () => {
    mockReadDirectory.mockResolvedValueOnce([file("de.json"), file("fr.json")]);
    // Destination probes fail (nothing there), source reads succeed.
    mockReadFile.mockImplementation(async (path: string) => {
      if (path.startsWith("/vault")) throw new Error("ENOENT");
      return `{"from":"${path}"}`;
    });

    expect(await copyLegacyLocales("/cloud", "/vault/.lettera/locales")).toBe(2);
    expect(mockCreateDirectory).toHaveBeenCalledWith("/vault/.lettera/locales");
    expect(mockWriteFile).toHaveBeenCalledWith(
      "/vault/.lettera/locales/de.json",
      '{"from":"/cloud/locales/de.json"}',
    );
    expect(mockWriteFile).toHaveBeenCalledWith(
      "/vault/.lettera/locales/fr.json",
      '{"from":"/cloud/locales/fr.json"}',
    );
  });

  it("never overwrites a bundle that already exists at the destination", async () => {
    mockReadDirectory.mockResolvedValueOnce([file("de.json"), file("fr.json")]);
    mockReadFile.mockImplementation(async (path: string) => {
      // de.json already lives at the destination; fr.json does not.
      if (path === "/config/lettera/locales/de.json") return '{"existing":true}';
      if (path.startsWith("/config")) throw new Error("ENOENT");
      return '{"legacy":true}';
    });

    expect(await copyLegacyLocales("/cloud", "/config/lettera/locales")).toBe(1);
    expect(mockWriteFile).toHaveBeenCalledTimes(1);
    expect(mockWriteFile).toHaveBeenCalledWith(
      "/config/lettera/locales/fr.json",
      '{"legacy":true}',
    );
  });

  it("keeps copying the other files when one write fails", async () => {
    mockReadDirectory.mockResolvedValueOnce([file("de.json"), file("fr.json")]);
    mockReadFile.mockImplementation(async (path: string) => {
      if (path.startsWith("/config")) throw new Error("ENOENT");
      return '{"legacy":true}';
    });
    mockWriteFile.mockImplementation(async (path: string) => {
      if (path.endsWith("de.json")) throw new Error("EACCES");
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    expect(await copyLegacyLocales("/cloud", "/config/lettera/locales")).toBe(1);
    expect(mockWriteFile).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("loadCommunityLocales", () => {
  it("registers bundles from every layer, with the later layer winning", async () => {
    mockReadDirectory.mockImplementation(async (dir: string) => {
      if (dir === "/config/lettera/locales") return [file("de.json"), file("fr.json")];
      if (dir === "/vault/.lettera/locales") return [file("de.json")];
      throw new Error("ENOENT");
    });
    mockReadFile.mockImplementation(async (path: string) => {
      if (path.startsWith("/vault")) return '{"language.name":"Deutsch (vault)"}';
      if (path.endsWith("fr.json")) return '{"language.name":"Francese"}';
      return '{"language.name":"Deutsch"}';
    });

    const languages = await loadCommunityLocales([
      "/config/lettera/locales",
      "/vault/.lettera/locales",
    ]);

    expect(languages.map((l) => l.code)).toEqual(["de", "fr"]);
    expect(languages.find((l) => l.code === "de")?.name).toBe("Deutsch (vault)");
    // The vault bundle is registered last, so it overwrites the config one.
    expect(i18n.addResourceBundle).toHaveBeenLastCalledWith(
      "de",
      "translation",
      { "language.name": "Deutsch (vault)" },
      true,
      true,
    );
  });

  it("still loads the config layer when the vault folder is missing", async () => {
    mockReadDirectory.mockImplementation(async (dir: string) => {
      if (dir === "/config/lettera/locales") return [file("de.json")];
      throw new Error("ENOENT");
    });
    mockReadFile.mockResolvedValue('{"language.name":"Deutsch"}');

    const languages = await loadCommunityLocales([
      "/config/lettera/locales",
      "/vault/.lettera/locales",
    ]);

    expect(languages).toEqual([{ code: "de", name: "Deutsch" }]);
  });

  it("accepts a single directory string", async () => {
    mockReadDirectory.mockResolvedValueOnce([file("de.json"), file("notes.md")]);
    mockReadFile.mockResolvedValue('{"language.name":"Deutsch"}');

    expect(await loadCommunityLocales("/config/lettera/locales")).toEqual([
      { code: "de", name: "Deutsch" },
    ]);
  });
});
