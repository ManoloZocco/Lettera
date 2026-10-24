import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import tauriConf from "../../src-tauri/tauri.conf.json";
import {
  classifyByExtension,
  isProjectProseCandidate,
  MARKDOWN_EXTENSIONS,
  PROSE_TEXT_EXTENSIONS,
  IMPORT_EXTENSIONS,
  CODE_EXTENSIONS,
} from "./document-formats";

describe("classifyByExtension", () => {
  it("classifies markdown as rich", () => {
    expect(classifyByExtension("/a/b.md")).toBe("rich");
    expect(classifyByExtension("/a/b.MDX")).toBe("rich");
    expect(classifyByExtension("/a/b.markdown")).toBe("rich");
  });

  it("opens the older Markdown spellings in the rich editor too", () => {
    expect(classifyByExtension("/a/b.mdown")).toBe("rich");
    expect(classifyByExtension("/a/b.MKD")).toBe("rich");
  });

  it("leaves R Markdown and Org in the code view, whose syntax TipTap would rewrite", () => {
    expect(classifyByExtension("/a/analisi.rmd")).toBe("code");
    expect(classifyByExtension("/a/note.org")).toBe("code");
  });

  it("classifies docx/odt/rtf as import", () => {
    expect(classifyByExtension("/a/b.docx")).toBe("import");
    expect(classifyByExtension("/a/b.rtf")).toBe("import");
    expect(classifyByExtension("/a/b.odt")).toBe("import");
  });

  it("classifies everything else as code", () => {
    expect(classifyByExtension("/a/b.html")).toBe("code");
    expect(classifyByExtension("/a/b.txt")).toBe("code");
    expect(classifyByExtension("/a/b.ini")).toBe("code");
    expect(classifyByExtension("/a/Makefile")).toBe("code");
    expect(classifyByExtension("/a/.gitignore")).toBe("code");
    expect(classifyByExtension("/a/b.weird")).toBe("code");
  });
});

describe("isProjectProseCandidate", () => {
  it("is true only for txt/text", () => {
    expect(isProjectProseCandidate("/p/cap1.txt")).toBe(true);
    expect(isProjectProseCandidate("/p/cap1.text")).toBe(true);
    expect(isProjectProseCandidate("/p/x.py")).toBe(false);
    expect(isProjectProseCandidate("/p/x.md")).toBe(false);
  });
});

describe("the Markdown file association", () => {
  it("lists exactly the extensions that open as Markdown", () => {
    const associations = tauriConf.bundle.fileAssociations as Array<{ ext: string[]; name: string }>;
    const markdown = associations.find((a) => a.name === "Markdown Document")!;
    expect([...markdown.ext].sort()).toEqual([...MARKDOWN_EXTENSIONS].sort());
  });
});

describe("the Rust side", () => {
  const rust = readFileSync(resolve(__dirname, "../../src-tauri/src/document_formats.rs"), "utf8");
  /** The strings of `const <name>: &[&str] = &[…]` in document_formats.rs. */
  const rustList = (name: string) => {
    const body = rust.match(new RegExp(`const ${name}: &\\[&str\\] = &\\[([^\\]]*)\\]`))?.[1] ?? "";
    return [...body.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  };

  it("searches and previews the same Markdown and plain-text extensions", () => {
    expect(rustList("MARKDOWN_EXTENSIONS").sort()).toEqual([...MARKDOWN_EXTENSIONS].sort());
    expect(rustList("PROSE_TEXT_EXTENSIONS").sort()).toEqual([...PROSE_TEXT_EXTENSIONS].sort());
  });
});

describe("extension lists", () => {
  it("do not overlap and code includes the baseline", () => {
    for (const e of [...MARKDOWN_EXTENSIONS, ...IMPORT_EXTENSIONS]) {
      expect(CODE_EXTENSIONS).not.toContain(e);
    }
    for (const e of ["txt", "py", "rs", "html", "htm", "json", "sh", "tsx"]) {
      expect(CODE_EXTENSIONS).toContain(e);
    }
  });
});
