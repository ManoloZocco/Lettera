import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { printCss, printDocument } from "./print";

const defaults = { margins: "narrow", fontSizePt: 12, lineSpacing: "double" } as const;

function makeEditor(content: string) {
  return new Editor({ element: document.createElement("div"), extensions: [StarterKit], content });
}

afterEach(() => {
  document.getElementById("lettera-print-root")?.remove();
  document.getElementById("lettera-print-style")?.remove();
  vi.restoreAllMocks();
});

describe("printCss", () => {
  it("hides the copy on screen and the app on paper, with the PDF page settings", () => {
    const css = printCss(defaults);
    expect(css).toMatch(/^\s*#lettera-print-root \{ display: none; \}/);
    expect(css).toContain("body > *:not(#lettera-print-root) { display: none !important; }");
    expect(css).toContain("@page { margin: 0.7in; }");
    expect(css).toContain("font-size: 12pt;");
    expect(css).toContain("line-height: 2;");
  });

  it("scopes the document styles to the printed copy", () => {
    expect(printCss(defaults)).toContain("#lettera-print-root h1 {");
    expect(printCss(defaults)).not.toMatch(/\n\s*h1 \{/);
  });

  it("starts the first page at the page margin, after the heading styles", () => {
    const css = printCss(defaults);
    const reset = css.indexOf("#lettera-print-root > :first-child { margin-top: 0; }");
    expect(reset).toBeGreaterThan(css.indexOf("#lettera-print-root h1 {"));
  });
});

describe("printDocument", () => {
  it("puts a sanitized copy of the document in the page, then opens the print dialog", () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    const editor = makeEditor("<h1>Titolo</h1><p>Testo</p>");

    printDocument(editor, defaults);

    const root = document.getElementById("lettera-print-root")!;
    expect(root.parentElement).toBe(document.body);
    expect(root.innerHTML).toContain("<h1>Titolo</h1>");
    expect(document.getElementById("lettera-print-style")?.textContent).toContain("@media print");
    expect(print).toHaveBeenCalledOnce();
    editor.destroy();
  });

  it("replaces the previous copy instead of adding another", () => {
    vi.spyOn(window, "print").mockImplementation(() => {});
    const first = makeEditor("<p>Primo</p>");
    const second = makeEditor("<p>Secondo</p>");

    printDocument(first, defaults);
    printDocument(second, defaults);

    expect(document.querySelectorAll("#lettera-print-root")).toHaveLength(1);
    expect(document.querySelectorAll("#lettera-print-style")).toHaveLength(1);
    expect(document.getElementById("lettera-print-root")!.textContent).toBe("Secondo");
    first.destroy();
    second.destroy();
  });
});
