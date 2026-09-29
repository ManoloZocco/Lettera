import { describe, expect, it } from "vitest";
import { htmlToMarkdown } from "./markdown";
import { detectEscapedMarkdown, repairMarkdown } from "./markdown-repair";

describe("detectEscapedMarkdown", () => {
  it("flags a Perplexity-style export", () => {
    expect(detectEscapedMarkdown("\\# Titolo \\*\\*bold\\*\\* \\[link\\]")).toBe(true);
  });

  it("ignores plain prose", () => {
    expect(detectEscapedMarkdown("# Titolo\n\nTesto normale con **bold**.")).toBe(false);
  });

  it("does not flag a LaTeX-heavy document", () => {
    const latex = [
      "$$\\begin{bmatrix} a \\\\ b \\end{bmatrix}$$",
      "Inline $x\\_1 + y\\_2$ e $z\\_3$ con $a\\#b$ e $c\\#d$.",
      "Ancora $p\\_i$, $q\\_j$ e `\\_underscore\\_`.",
    ].join("\n\n");
    expect(detectEscapedMarkdown(latex)).toBe(false);
  });

  it("flags a Perplexity export with escaped headings, bold and tables", () => {
    const src =
      "\\#\\# Introduzione Testo con \\*\\*grassetto\\*\\* e \\*corsivo\\*. " +
      "\\#\\# Dati \\| a \\| b \\| \\| --- \\| --- \\| \\| 1 \\| 2 \\|";
    expect(detectEscapedMarkdown(src)).toBe(true);
  });

  it("does not flag a file saved by Lettera with literal brackets and underscores", () => {
    // Turndown escapes every literal [ ] _ * on save; reopening the file must
    // not look like a broken export.
    const md = htmlToMarkdown(
      "<h1>La Tragedia dei Beni Comuni</h1>" +
        "<p>Hardin [1968] scrive [p. 1244] che [N.d.T.] la <em>carrying capacity</em> [sic] [...].</p>" +
        "<p>Vedi snake_case, file_name e nota [1], [2], [3].</p>" +
        "<blockquote><p>“Il problema [demografico] non ha una soluzione tecnica.”</p></blockquote>",
    );
    expect(md).toContain("\\[1968\\]");
    expect(detectEscapedMarkdown(md)).toBe(false);
  });

  it("does not flag prose with many escaped literal asterisks", () => {
    const md = "Moltiplica 2 \\* 3 \\* 4 \\* 5 \\* 6 \\* 7 e ottieni il prodotto.";
    expect(detectEscapedMarkdown(md)).toBe(false);
  });
});

describe("repairMarkdown", () => {
  it("removes backslash escapes from prose", () => {
    expect(repairMarkdown("\\#\\# Titolo con \\*\\*bold\\*\\*")).toBe("## Titolo con **bold**");
  });

  it("splits a heading glued to the previous sentence", () => {
    expect(repairMarkdown("Fine paragrafo. ## Nuova sezione")).toBe(
      "Fine paragrafo.\n\n## Nuova sezione",
    );
  });

  it("splits collapsed table rows", () => {
    expect(repairMarkdown("| a | b | | --- | --- | | 1 | 2 |")).toBe(
      "| a | b |\n| --- | --- |\n| 1 | 2 |",
    );
  });

  it("keeps an empty table cell inside its row", () => {
    expect(repairMarkdown("| a | b | c | | --- | --- | --- | | 1 | | 3 |")).toBe(
      "| a | b | c |\n| --- | --- | --- |\n| 1 | | 3 |",
    );
  });

  it("preserves backslashes inside a fenced code block", () => {
    const src = 'Testo. ```js\nconst re = /a\\.b/;\nconst p = "C:\\\\dir";\n```';
    expect(repairMarkdown(src)).toContain('const re = /a\\.b/;');
    expect(repairMarkdown(src)).toContain('"C:\\\\dir"');
  });

  it("does not turn a code comment into a heading", () => {
    const src = "```python\nx = 1  # commento\n```";
    expect(repairMarkdown(src)).toBe(src);
  });

  it("preserves LaTeX commands inside math", () => {
    const src = "Formula: $$\\begin{bmatrix} a \\\\ b \\end{bmatrix}$$ fine.";
    expect(repairMarkdown(src)).toContain("\\begin{bmatrix}");
    expect(repairMarkdown(src)).toContain("a \\\\ b");
  });

  it("preserves backslashes inside inline code", () => {
    expect(repairMarkdown("Usa `\\d+` per le cifre.")).toBe("Usa `\\d+` per le cifre.");
  });

  it("puts each footnote definition on its own line", () => {
    expect(repairMarkdown("Testo finale. [^1]: Prima nota [^2]: Seconda nota")).toBe(
      "Testo finale.\n[^1]: Prima nota\n[^2]: Seconda nota",
    );
  });

  it("leaves an inline footnote reference in place", () => {
    expect(repairMarkdown("Come detto [^1] nel testo.")).toBe("Come detto [^1] nel testo.");
  });

  it("converts a collapsed thematic break", () => {
    expect(repairMarkdown("Prima *** Dopo")).toBe("Prima\n\n---\n\nDopo");
  });
});
