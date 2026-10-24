import { describe, expect, it } from "vitest";
import {
  isInternalKey,
  isSyncableFileName,
  isValidVaultKey,
  pendingPathForKey,
  syncPauseReason,
  vaultPathForKey,
  vaultSyncKey,
} from "./vault-sync";

describe("isSyncableFileName", () => {
  it("carries the text formats people write in", () => {
    for (const name of ["uno.md", "UNO.MD", "appunti.txt", "tesi.markdown", "note.org"]) {
      expect(isSyncableFileName(name)).toBe(true);
    }
  });

  it("carries every file Lettera opens as Markdown, MDX included", () => {
    for (const name of ["pagina.mdx", "vecchio.mdown", "vecchio.MKD"]) {
      expect(isSyncableFileName(name)).toBe(true);
    }
  });

  it("keeps carrying the prose that opens in the code view", () => {
    for (const name of ["note.text", "analisi.rmd", "agenda.org"]) {
      expect(isSyncableFileName(name)).toBe(true);
    }
  });

  it("leaves binaries and extension-less files out", () => {
    for (const name of ["foto.png", "libro.pdf", "archivio.zip", "Makefile", ".gitignore"]) {
      expect(isSyncableFileName(name)).toBe(false);
    }
  });
});

describe("isValidVaultKey", () => {
  it("accepts the keys a vault produces", () => {
    expect(isValidVaultKey("uno.md")).toBe(true);
    expect(isValidVaultKey("capitoli/parte 1/uno.md")).toBe(true);
    expect(isValidVaultKey("appunti/città e memoria.md")).toBe(true);
  });

  it("refuses anything that could climb out of the vault", () => {
    for (const key of [
      "",
      "/etc/passwd",
      "../fuori.md",
      "capitoli/../../fuori.md",
      "capitoli//uno.md",
      "capitoli/./uno.md",
      "capitoli/",
      "C:/Windows/evil.md",
      "capitoli\\uno.md",
      "uno\0.md",
    ]) {
      expect(isValidVaultKey(key), key).toBe(false);
    }
  });
});

describe("vaultSyncKey", () => {
  it("maps a file inside the vault to its relative key", () => {
    expect(vaultSyncKey("/home/m/Scrittura", "/home/m/Scrittura/capitoli/uno.md", false)).toBe(
      "capitoli/uno.md",
    );
  });

  it("keeps the original casing on a case-insensitive filesystem", () => {
    expect(vaultSyncKey("/Users/m/Scrittura", "/users/m/Scrittura/Capitoli/Uno.md", true)).toBe(
      "Capitoli/Uno.md",
    );
  });

  it("works with Windows separators on both sides", () => {
    expect(vaultSyncKey("C:\\Users\\m\\Vault", "C:\\Users\\m\\Vault\\capitoli\\uno.md", true)).toBe(
      "capitoli/uno.md",
    );
  });

  it("returns null for a guest file", () => {
    expect(vaultSyncKey("/home/m/Scrittura", "/home/m/Scrivania/ospite.md", false)).toBeNull();
  });

  it("returns null when there is no vault", () => {
    expect(vaultSyncKey("", "/home/m/uno.md", false)).toBeNull();
  });

  it("leaves images out of the perimeter", () => {
    expect(vaultSyncKey("/home/m/Scrittura", "/home/m/Scrittura/foto.png", false)).toBeNull();
  });

  it("leaves Lettera's own folder out", () => {
    expect(
      vaultSyncKey("/home/m/Scrittura", "/home/m/Scrittura/.lettera/history/uno.md/1.md", false),
    ).toBeNull();
  });
});

describe("isInternalKey", () => {
  it("recognises the vault's house-keeping folder", () => {
    expect(isInternalKey(".lettera")).toBe(true);
    expect(isInternalKey(".lettera/pending/uno.md")).toBe(true);
    expect(isInternalKey("lettera/uno.md")).toBe(false);
    expect(isInternalKey("capitoli/.lettera.md")).toBe(false);
  });
});

describe("vaultPathForKey", () => {
  it("joins the key onto the vault", () => {
    expect(vaultPathForKey("/home/m/Scrittura", "capitoli/uno.md")).toBe(
      "/home/m/Scrittura/capitoli/uno.md",
    );
  });

  it("drops a trailing separator on the vault", () => {
    expect(vaultPathForKey("/home/m/Scrittura/", "uno.md")).toBe("/home/m/Scrittura/uno.md");
  });

  it("uses backslashes when the vault does", () => {
    expect(vaultPathForKey("C:\\Users\\m\\Vault", "capitoli/uno.md")).toBe(
      "C:\\Users\\m\\Vault\\capitoli\\uno.md",
    );
  });

  it("refuses a key that would write outside the vault", () => {
    expect(vaultPathForKey("/home/m/Scrittura", "../../.ssh/authorized_keys")).toBeNull();
    expect(vaultPathForKey("/home/m/Scrittura", "/etc/passwd")).toBeNull();
  });
});

describe("pendingPathForKey", () => {
  it("parks the content under the vault's own folder", () => {
    expect(pendingPathForKey("/home/m/Scrittura", "capitoli/uno.md")).toBe(
      "/home/m/Scrittura/.lettera/pending/capitoli/uno.md",
    );
  });

  it("refuses a hostile key here too", () => {
    expect(pendingPathForKey("/home/m/Scrittura", "../fuori.md")).toBeNull();
  });
});

describe("syncPauseReason", () => {
  it("pauses when no vault is chosen", () => {
    expect(syncPauseReason("", null)).toBe("no-vault");
  });

  it("pauses when the vault is not on this disk right now", () => {
    expect(syncPauseReason("/Volumes/Esterno/Scrittura", false)).toBe("vault-missing");
  });

  it("does not pause while the check is still open", () => {
    expect(syncPauseReason("/home/m/Scrittura", null)).toBeNull();
  });

  it("runs when the vault is there", () => {
    expect(syncPauseReason("/home/m/Scrittura", true)).toBeNull();
  });
});
