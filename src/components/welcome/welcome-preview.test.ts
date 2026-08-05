import { describe, it, expect } from "vitest";
import { buildPreviewHtml, countPreview, escapeHtml, type PreviewCopy } from "./welcome-preview";

const COPY: PreviewCopy = {
  title: "La prima pagina",
  lead: "Questo foglio è vivo:",
  leadEmphasis: "prova a scriverci dentro.",
  body: "Ogni impostazione cambia questo testo.",
  dialogueQuote: "«Da dove comincio?»",
  dialogueTail: "chiese, guardando il foglio.",
  quote: "Scrivere è riscrivere.",
  quoteAuthor: "Una citazione",
  listIntro: "Markdown mentre digiti:",
  listItems: ["# per i titoli", "**grassetto**", "> per le citazioni"],
  closing: "Il resto è la tua voce.",
};

describe("escapeHtml", () => {
  it("neutralises markup so locale strings can never inject nodes", () => {
    expect(escapeHtml(`<img src=x onerror="alert(1)">`)).toBe(
      "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;",
    );
  });

  it("escapes ampersands before the entities it introduces", () => {
    expect(escapeHtml("Tom & <Jerry>")).toBe("Tom &amp; &lt;Jerry&gt;");
  });

  it("leaves ordinary prose untouched", () => {
    expect(escapeHtml("Scrivere è riscrivere")).toBe("Scrivere è riscrivere");
  });
});

describe("countPreview", () => {
  it("counts words, non-space characters and reading time", () => {
    expect(countPreview("uno due tre")).toEqual({ words: 3, characters: 9, minutes: 1 });
  });

  it("treats runs of whitespace and newlines as a single separator", () => {
    expect(countPreview("  uno \n\n  due\t\ttre  ").words).toBe(3);
  });

  it("reports zero for empty or blank text", () => {
    expect(countPreview("   \n ")).toEqual({ words: 0, characters: 0, minutes: 0 });
  });

  it("rounds reading time up from one minute, never to zero", () => {
    const text = Array.from({ length: 30 }, () => "parola").join(" ");
    expect(countPreview(text).minutes).toBe(1);
  });

  it("scales reading time with length", () => {
    const text = Array.from({ length: 620 }, () => "parola").join(" ");
    expect(countPreview(text).minutes).toBe(3);
  });
});

describe("buildPreviewHtml", () => {
  it("renders the blocks the preview stylesheet expects", () => {
    const html = buildPreviewHtml(COPY);
    expect(html).toContain("<h1>La prima pagina</h1>");
    expect(html).toContain("<strong>prova a scriverci dentro.</strong>");
    expect(html).toContain("<blockquote>");
    expect(html).toContain("<cite>Una citazione</cite>");
    expect(html.match(/<li>/g)).toHaveLength(3);
    expect(html).toContain("<em>Il resto è la tua voce.</em>");
  });

  it("marks the hooks the writing-mode demos rely on", () => {
    const html = buildPreviewHtml(COPY);
    // Focus and Typewriter light up a single block; Dialogue Focus lights up
    // the quoted speech and dims the narrative tail around it.
    expect(html).toContain(`<p class="wc-block--active">Ogni impostazione cambia questo testo.</p>`);
    expect(html).toContain(`<span class="wc-dialogue">«Da dove comincio?»</span>`);
    expect(html).toContain("</span> chiese, guardando il foglio.</p>");
  });

  it("escapes the Markdown samples instead of rendering them", () => {
    const html = buildPreviewHtml({ ...COPY, listItems: ["<b>fake</b>"] });
    expect(html).toContain("<li>&lt;b&gt;fake&lt;/b&gt;</li>");
    expect(html).not.toContain("<b>fake</b>");
  });
});
