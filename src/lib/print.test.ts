import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import { cssLengthToPt, documentPrintLayout, printCss, printDocument, printHtml } from "./print";
import { compilePrintLayout } from "./compile";
import { DEFAULT_COMPILE_CONFIG } from "./binder";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@/components/editor/extensions/MermaidDiagram", () => ({
  renderMermaidForPrint: async (source: string) => {
    if (!source.startsWith("graph")) throw new Error("not a diagram");
    return `<svg data-source="${source}"></svg>`;
  },
}));

const defaults = { margins: "narrow", fontSizePt: 12, lineSpacing: "double" } as const;
const layout = documentPrintLayout(defaults);

function makeEditor(content: string) {
  return new Editor({ element: document.createElement("div"), extensions: [StarterKit], content });
}

afterEach(() => {
  document.getElementById("lettera-print-root")?.remove();
  document.getElementById("lettera-print-style")?.remove();
  vi.mocked(invoke).mockClear();
});

describe("printCss", () => {
  it("hides the copy on screen and the app on paper, with the PDF page settings", () => {
    const css = printCss(layout);
    expect(css).toMatch(/^\s*#lettera-print-root \{[^}]*left: -10000px;[^}]*visibility: hidden;/);
    expect(css).toContain("body > *:not(#lettera-print-root) { display: none !important; }");
    expect(css).toContain("@page { margin: 0.7in; }");
    expect(css).toContain("font-size: 12pt;");
    expect(css).toContain("line-height: 2;");
  });

  it("scopes the document styles to the printed copy", () => {
    expect(printCss(layout)).toContain("#lettera-print-root h1 {");
    expect(printCss(layout)).not.toMatch(/\n\s*h1 \{/);
  });

  it("starts the first page at the page margin, after the heading styles", () => {
    const css = printCss(layout);
    const reset = css.indexOf("#lettera-print-root > :first-child { margin-top: 0; }");
    expect(reset).toBeGreaterThan(css.indexOf("#lettera-print-root h1 {"));
  });
});

describe("printDocument", () => {
  it("puts a sanitized copy of the document in the page, then opens the print dialog", async () => {
    const editor = makeEditor("<h1>Titolo</h1><p>Testo</p>");

    await printDocument(editor, defaults, "Lettera a Lucia");

    const root = document.getElementById("lettera-print-root")!;
    expect(root.parentElement).toBe(document.body);
    expect(root.innerHTML).toContain("<h1>Titolo</h1>");
    expect(document.getElementById("lettera-print-style")?.textContent).toContain("@media print");
    expect(invoke).toHaveBeenCalledExactlyOnceWith("print_page", { title: "Lettera a Lucia", marginPt: 0 });
    editor.destroy();
  });

  it("replaces the previous copy instead of adding another", async () => {
    const first = makeEditor("<p>Primo</p>");
    const second = makeEditor("<p>Secondo</p>");

    await printDocument(first, defaults);
    await printDocument(second, defaults);

    expect(document.querySelectorAll("#lettera-print-root")).toHaveLength(1);
    expect(document.querySelectorAll("#lettera-print-style")).toHaveLength(1);
    expect(document.getElementById("lettera-print-root")!.textContent).toBe("Secondo");
    first.destroy();
    second.destroy();
  });
});

describe("printHtml", () => {
  it("prints sanitized HTML with the given layout", async () => {

    await printHtml('<p>Capitolo</p><img src="x" onerror="alert(1)">', {
      margin: "1.3in",
      fontFamily: "'Courier Prime', Georgia, serif",
      fontSizePt: 13,
      lineHeight: 1.4,
    });
    const root = document.getElementById("lettera-print-root")!;
    expect(root.innerHTML).toContain("<p>Capitolo</p>");
    expect(root.innerHTML).not.toContain("onerror");
    const css = document.getElementById("lettera-print-style")!.textContent!;
    expect(css).toContain("@page { margin: 1.3in; }");
    expect(css).toContain("font-family: 'Courier Prime', Georgia, serif;");
    expect(css).toContain("line-height: 1.4;");
    expect(invoke).toHaveBeenCalledOnce();
  });

  it("keeps the page breaks between compiled chapters", async () => {

    await printHtml('<p>Uno</p><div style="break-before: page;"></div><p>Due</p>', compilePrintLayout(DEFAULT_COMPILE_CONFIG));

    expect(document.getElementById("lettera-print-root")!.innerHTML).toContain('style="break-before: page;"');
  });
});

describe("cssLengthToPt", () => {
  it("converts the lengths used for page margins", () => {
    expect(cssLengthToPt("1in")).toBe(72);
    expect(cssLengthToPt("0.7in")).toBeCloseTo(50.4);
    expect(cssLengthToPt("2.54cm")).toBeCloseTo(72);
    expect(cssLengthToPt("96px")).toBe(72);
    expect(cssLengthToPt("auto")).toBe(0);
  });
});

describe("printCss without a page margin", () => {
  it("leaves the margin to the native side", () => {
    expect(printCss(layout, false)).toContain("@page { margin: 0; }");
    expect(printCss(layout)).toContain("@page { margin: 0.7in; }");
  });
});

describe("printHtml fix-ups", () => {
  const layout = { margin: "1in", fontFamily: "serif", fontSizePt: 11, lineHeight: 1.5 };

  it("keeps local image sources the sanitizer drops, and only those it can load", async () => {

    await printHtml(
      '<img src="localfile://localhost/doc/a.png" alt="a"><img src="javascript:alert(1)" alt="b">',
      layout,
    );
    const [local, script] = document.querySelectorAll<HTMLImageElement>("#lettera-print-root img");
    expect(local!.getAttribute("src")).toBe("localfile://localhost/doc/a.png");
    expect(script!.getAttribute("src")).toBeNull();
  });

  it("keeps the first number of an ordered list", async () => {

    await printHtml('<ol start="7"><li>Sette</li></ol><ol><li>Uno</li></ol>', layout);
    const [fromSeven, fromOne] = document.querySelectorAll("#lettera-print-root ol");
    expect(fromSeven!.getAttribute("start")).toBe("7");
    expect(fromOne!.hasAttribute("start")).toBe(false);
  });

  it("draws formulas with KaTeX, or keeps their source when they do not draw", async () => {
    await printHtml(
      '<p><span data-type="math-inline">E = mc^2</span> <span data-type="math-inline">\\frac{</span></p>' +
        '<div data-type="math-block">\\sum_{i=1}^n i</div>',
      layout,
    );

    const [drawn, failed] = document.querySelectorAll('#lettera-print-root [data-type="math-inline"]');
    expect(drawn!.querySelector(".katex")).not.toBeNull();
    expect(failed!.textContent).toBe("\\frac{");
    expect(document.querySelector('#lettera-print-root [data-type="math-block"] .katex-display')).not.toBeNull();
  });

  it("shrinks a display formula wider than the text, and only that one", async () => {
    // jsdom lays nothing out: the copy is 600px wide, and a formula is as
    // wide as its source says.
    const scrollWidth = vi
      .spyOn(HTMLElement.prototype, "scrollWidth", "get")
      .mockImplementation(function (this: HTMLElement) {
        return this.textContent === "larga" ? 800 : 300;
      });
    const clientWidth = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(600);
    try {
      await printHtml('<div data-type="math-block">larga</div><div data-type="math-block">stretta</div>', layout);
    } finally {
      scrollWidth.mockRestore();
      clientWidth.mockRestore();
    }

    const [wide, narrow] = document.querySelectorAll<HTMLElement>('#lettera-print-root [data-type="math-block"]');
    expect(wide!.style.fontSize).toBe("0.75em");
    expect(narrow!.style.fontSize).toBe("");
  });

  it("draws diagrams again in the light theme, or keeps their source when they do not draw", async () => {
    await printHtml(
      '<div data-type="mermaid-diagram"><pre><code>graph TD</code></pre></div>' +
        '<div data-type="mermaid-diagram"><pre><code>non un diagramma</code></pre></div>',
      layout,
    );

    const [valid, invalid] = document.querySelectorAll('#lettera-print-root [data-type="mermaid-diagram"]');
    expect(valid!.innerHTML).toBe('<svg data-source="graph TD"></svg>');
    expect(invalid!.textContent).toBe("non un diagramma");
  });
});

describe("compilePrintLayout", () => {
  it("maps the compile settings to the printed page", () => {
    expect(
      compilePrintLayout({ ...DEFAULT_COMPILE_CONFIG, margins: "wide", lineSpacing: "double", fontFamily: "Literata", fontSizePt: 14 }),
    ).toEqual({ margin: "1.3in", fontFamily: "'Literata', Georgia, serif", fontSizePt: 14, lineHeight: 2 });
  });
});
