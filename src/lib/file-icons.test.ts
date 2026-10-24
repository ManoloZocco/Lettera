import { describe, it, expect } from "vitest";
import tauriConf from "../../src-tauri/tauri.conf.json";
import { isOpenable } from "./file-icons";
import { CODE_EXTENSIONS } from "./document-formats";

describe("isOpenable", () => {
  it.each(["a.py", "a.ini", "a.md", "a.png", "a.docx", "Makefile"])("%s can be opened", (name) => {
    expect(isOpenable(name)).toBe(true);
  });
});

describe("file associations", () => {
  const associations = tauriConf.bundle.fileAssociations as Array<{ ext: string[]; name: string }>;

  it("cover every code extension", () => {
    const all = new Set(associations.flatMap((a) => a.ext));
    for (const ext of CODE_EXTENSIONS) expect(all, ext).toContain(ext);
  });

  it("keep rtf with the formatted documents, not with plain text", () => {
    const plain = associations.find((a) => a.ext.includes("txt"))!;
    const rtf = associations.find((a) => a.ext.includes("rtf"))!;
    expect(rtf).not.toBe(plain);
    expect(rtf.ext).toContain("docx");
  });
});
