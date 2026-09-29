// src/lib/export-office.test.ts
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { DEFAULT_COMPILE_CONFIG } from "./binder";
import type { CompileDocument } from "./compile";
import { buildCompiledJson, exportCompiledDocument } from "./compile-export";
import type { DocNode, DocumentExportOptions } from "./export-document";
import { buildDocx } from "./export-docx";
import { loadExportImages, probeImage } from "./export-images";
import { buildOdt } from "./export-odt";

// 40×20 red PNG
const PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAUCAIAAABwJOjsAAAAJElEQVR4nO3NMQ0AAAwEofdvupVxCwk7uy3RrGKxWCwWi8WJB336HQ594lo5AAAAAElFTkSuQmCC";

const text = (t: string, marks?: DocNode["marks"]): DocNode => ({ type: "text", text: t, ...(marks ? { marks } : {}) });
const para = (...content: DocNode[]): DocNode => ({ type: "paragraph", content });
const item = (...content: DocNode[]): DocNode => ({ type: "listItem", content });
const doc = (...content: DocNode[]): DocNode => ({ type: "doc", content });

/** Everything the old exporter lost, in one document. */
const SAMPLE = doc(
  para(
    text("Vedi "),
    text("il sito", [{ type: "link", attrs: { href: "https://example.com/a?b=1&c=2" } }]),
    text(" e la nota"),
    { type: "footnoteRef", attrs: { id: "fn-1", index: 1 } },
    text("."),
  ),
  { type: "orderedList", attrs: { start: 1 }, content: [item(para(text("primo"))), item(para(text("secondo")))] },
  para(text("In mezzo.")),
  {
    type: "orderedList",
    attrs: { start: 3 },
    content: [item(para(text("terzo")), para(text("continua la voce"))), item(para(text("quarto")))],
  },
  { type: "blockquote", content: [para(text("Citazione")), { type: "bulletList", content: [item(para(text("in citazione")))] }] },
  { type: "codeBlock", content: [text("riga uno\n    riga due")] },
  { type: "image", attrs: { src: PNG, alt: "Rettangolo", caption: "Didascalia" } },
  { type: "footnoteContent", attrs: { id: "fn-1", index: 1 }, content: [text("Testo della nota.")] },
);

async function unzip(bytes: Uint8Array) {
  return JSZip.loadAsync(bytes);
}

async function read(zip: JSZip, path: string): Promise<string> {
  const file = zip.file(path);
  if (!file) throw new Error(`missing ${path}`);
  return file.async("string");
}

function expectWellFormed(xml: string) {
  const parsed = new DOMParser().parseFromString(xml, "application/xml");
  expect(parsed.getElementsByTagName("parsererror")).toHaveLength(0);
}

async function options(root: DocNode, extra: Partial<DocumentExportOptions> = {}): Promise<DocumentExportOptions> {
  return { title: "Prova", language: "it", images: await loadExportImages(root), ...extra };
}

describe("probeImage", () => {
  it("reads PNG dimensions from the header", () => {
    const bytes = Uint8Array.from(atob(PNG.split(",")[1]!), (c) => c.charCodeAt(0));
    expect(probeImage(bytes)).toEqual({ type: "png", width: 40, height: 20 });
  });

  it("reads JPEG dimensions from the frame header", () => {
    // SOI, APP0 (length 16), SOF0 with height 30 and width 50
    const jpeg = new Uint8Array([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01,
      0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x1e, 0x00, 0x32, 0x03, 0x01, 0x22, 0x00,
    ]);
    expect(probeImage(jpeg)).toEqual({ type: "jpg", width: 50, height: 30 });
  });

  it("rejects formats Word cannot embed", () => {
    expect(probeImage(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'/>"))).toBeNull();
  });
});

describe("buildDocx", () => {
  it("turns footnotes into real Word footnotes and keeps their text", async () => {
    const zip = await unzip(await buildDocx(SAMPLE, await options(SAMPLE)));
    const body = await read(zip, "word/document.xml");
    const notes = await read(zip, "word/footnotes.xml");
    expect(body).toContain("<w:footnoteReference");
    expect(notes).toContain("Testo della nota.");
    // The note lives at its reference, not repeated at the end of the body.
    expect(body).not.toContain("Testo della nota.");
  });

  it("writes links as clickable hyperlinks", async () => {
    const zip = await unzip(await buildDocx(SAMPLE, await options(SAMPLE)));
    const body = await read(zip, "word/document.xml");
    const rels = await read(zip, "word/_rels/document.xml.rels");
    expect(body).toMatch(/<w:hyperlink[^>]*r:id=/);
    expect(rels).toContain('Target="https://example.com/a?b=1&amp;c=2"');
  });

  it("restarts every ordered list and honours its start number", async () => {
    const zip = await unzip(await buildDocx(SAMPLE, await options(SAMPLE)));
    const numbering = await read(zip, "word/numbering.xml");
    const body = await read(zip, "word/document.xml");
    const numIds = [...body.matchAll(/<w:numId w:val="(\d+)"\/>/g)].map((m) => m[1]);
    // primo/secondo share one list, terzo/quarto another, the quote bullet a third.
    expect(new Set(numIds).size).toBe(3);
    expect(numbering).toContain('<w:start w:val="3"/>');
  });

  it("does not put a second marker on a continuation paragraph", async () => {
    const zip = await unzip(await buildDocx(SAMPLE, await options(SAMPLE)));
    const body = await read(zip, "word/document.xml");
    const paragraph = body.split("<w:p>").find((p) => p.includes("continua la voce"))!;
    expect(paragraph).not.toContain("<w:numPr>");
  });

  it("keeps lists inside quotes and the lines of code blocks", async () => {
    const zip = await unzip(await buildDocx(SAMPLE, await options(SAMPLE)));
    const body = await read(zip, "word/document.xml");
    expect(body).toContain("in citazione");
    expect(body).toMatch(/riga uno<\/w:t><\/w:r><w:r>(<w:rPr>.*?<\/w:rPr>)?<w:br\/>/);
    expect(body).toContain('<w:t xml:space="preserve">    riga due</w:t>');
  });

  it("embeds images at their proportions, with alt text and caption", async () => {
    const zip = await unzip(await buildDocx(SAMPLE, await options(SAMPLE)));
    const body = await read(zip, "word/document.xml");
    expect(Object.keys(zip.files).some((f) => f.startsWith("word/media/"))).toBe(true);
    expect(body).toContain('<wp:extent cx="381000" cy="190500"/>');
    expect(body).toContain('descr="Rettangolo"');
    expect(body).toContain("Didascalia");
  });

  it("sets the document language and never signs the file as Un-named", async () => {
    const zip = await unzip(await buildDocx(SAMPLE, await options(SAMPLE)));
    expect(await read(zip, "word/styles.xml")).toContain('w:val="it-IT"');
    expect(await read(zip, "docProps/core.xml")).not.toContain("Un-named");
  });

  it("falls back to a placeholder when an image cannot be read", async () => {
    const root = doc({ type: "image", attrs: { src: "relativo/manca.png", alt: "Uno schema" } });
    const zip = await unzip(await buildDocx(root, await options(root)));
    expect(await read(zip, "word/document.xml")).toContain("[Uno schema]");
  });
});

describe("buildOdt", () => {
  it("produces a valid package: stored mimetype first, well-formed parts, manifest", async () => {
    const bytes = await buildOdt(SAMPLE, await options(SAMPLE));
    // A reader sniffs the type from the first local file header.
    expect(new TextDecoder().decode(bytes.subarray(30, 38))).toBe("mimetype");
    expect(new TextDecoder().decode(bytes.subarray(38, 77))).toBe("application/vnd.oasis.opendocument.text");
    const zip = await unzip(bytes);
    for (const part of ["content.xml", "styles.xml", "meta.xml", "META-INF/manifest.xml"]) {
      expectWellFormed(await read(zip, part));
    }
    const manifest = await read(zip, "META-INF/manifest.xml");
    expect(manifest).toContain('manifest:full-path="Pictures/image1.png" manifest:media-type="image/png"');
    expect(zip.file("Pictures/image1.png")).not.toBeNull();
  });

  it("writes footnotes, links, list numbering and code whitespace", async () => {
    const zip = await unzip(await buildOdt(SAMPLE, await options(SAMPLE)));
    const content = await read(zip, "content.xml");
    expect(content).toMatch(
      /<text:note text:id="ftn1" text:note-class="footnote"><text:note-citation>1<\/text:note-citation><text:note-body><text:p text:style-name="Footnote">Testo della nota\.<\/text:p>/,
    );
    expect(content).toContain('xlink:href="https://example.com/a?b=1&amp;c=2"');
    expect(content).toContain('<text:list-item text:start-value="3">');
    expect(content).toContain('riga uno<text:line-break/><text:s text:c="4"/>riga due');
    expect(content).toContain("<svg:desc>Rettangolo</svg:desc>");
  });

  it("sets language and author in the metadata", async () => {
    const zip = await unzip(await buildOdt(SAMPLE, await options(SAMPLE, { author: "Manolo Zocco" })));
    expect(await read(zip, "meta.xml")).toContain("<dc:creator>Manolo Zocco</dc:creator>");
    expect(await read(zip, "styles.xml")).toContain('fo:language="it" fo:country="IT"');
  });

  it("covers the cells swallowed by column and row spans", async () => {
    const cell = (t: string, attrs: Record<string, unknown> = {}): DocNode => ({ type: "tableCell", attrs, content: [para(text(t))] });
    const root = doc({
      type: "table",
      content: [
        { type: "tableRow", content: [{ type: "tableHeader", content: [para(text("A"))] }, { type: "tableHeader", content: [para(text("B"))] }, { type: "tableHeader", content: [para(text("C"))] }] },
        { type: "tableRow", content: [cell("largo", { colspan: 2 }), cell("alto", { rowspan: 2 })] },
        { type: "tableRow", content: [cell("x"), cell("y")] },
      ],
    });
    const zip = await unzip(await buildOdt(root, await options(root)));
    const content = await read(zip, "content.xml");
    expectWellFormed(content);
    const rows = content.match(/<table:table-row>.*?<\/table:table-row>/g)!;
    // Every row spans the full three-column grid.
    for (const row of rows) {
      expect((row.match(/<table:(table-cell|covered-table-cell)[ />]/g) ?? []).length).toBe(3);
    }
    expect(content).toContain("<table:table-header-rows>");
    expect(content).toContain('table:number-columns-spanned="2"');
    expect(content).toContain('table:number-rows-spanned="2"');
  });
});

describe("compiled manuscripts", () => {
  const chapter = (id: string, title: string, markdown: string, missing = false): CompileDocument => ({
    id,
    title,
    path: `${id}.md`,
    markdown,
    html: "",
    wordCount: 0,
    missing,
  });
  const docs = [
    chapter("uno", "Capitolo uno", "---\ntags: bozza\n---\nTesto con **grassetto** e nota[^1].\n\n[^1]: Nota del primo."),
    chapter("manca", "Mancante", "", true),
    chapter("due", "Capitolo due", "Altra nota[^1].\n\n[^1]: Nota del secondo."),
  ];

  it("parses Markdown instead of copying it as plain text", () => {
    const json = buildCompiledJson(docs, DEFAULT_COMPILE_CONFIG);
    const serialized = JSON.stringify(json);
    expect(serialized).not.toContain("**");
    expect(serialized).not.toContain("tags: bozza");
    expect(serialized).toContain('"type":"bold"');
    expect(serialized).not.toContain("Mancante");
  });

  it("keeps the footnotes of each chapter apart", async () => {
    const zip = await unzip(await exportCompiledDocument("odt", docs, DEFAULT_COMPILE_CONFIG, "Libro"));
    const content = await read(zip, "content.xml");
    expect(content).toContain("<text:note-citation>1</text:note-citation><text:note-body><text:p text:style-name=\"Footnote\">Nota del primo.");
    expect(content).toContain("<text:note-citation>2</text:note-citation><text:note-body><text:p text:style-name=\"Footnote\">Nota del secondo.");
  });

  it("starts every chapter after the first on a new page and numbers the pages", async () => {
    const zip = await unzip(await exportCompiledDocument("docx", docs, DEFAULT_COMPILE_CONFIG, "Libro"));
    const body = await read(zip, "word/document.xml");
    expect(body.match(/<w:pageBreakBefore\/>/g)).toHaveLength(1);
    expect(Object.keys(zip.files).some((f) => /^word\/footer\d*\.xml$/.test(f))).toBe(true);
  });
});
