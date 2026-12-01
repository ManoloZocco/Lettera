import { describe, it, expect, afterEach } from "vitest";
import { Editor } from "@tiptap/core";
import { createDocumentExtensions } from "@/components/editor/document-extensions";
import { markdownToHtml, htmlToMarkdown } from "./markdown";

let editor: Editor | null = null;

afterEach(() => {
  editor?.destroy();
  editor = null;
});

/** Opens Markdown the way a document is opened: its HTML set into the editor. */
function open(md: string): Editor {
  editor?.destroy();
  const element = document.createElement("div");
  editor = new Editor({ element, extensions: createDocumentExtensions({ placeholder: "" }), content: "" });
  editor.commands.setContent(markdownToHtml(md), { emitUpdate: false });
  return editor;
}

describe("tab characters saved to Markdown", () => {
  it("are written as they are between two words", () => {
    expect(htmlToMarkdown("<p>a\tb</p>")).toBe("a\tb");
    expect(htmlToMarkdown("<p>a\t\tb</p>")).toBe("a\t\tb");
  });

  it("are written as &#9; at the start of a line, where Markdown would read an indented code block", () => {
    expect(htmlToMarkdown("<p>\trientro</p>")).toBe("&#9;rientro");
  });

  it("are written as &#9; at the end of a line, where Markdown would drop them", () => {
    expect(htmlToMarkdown("<p>fine\t</p>")).toBe("fine&#9;");
  });

  it("are written as &#9; next to a space", () => {
    expect(htmlToMarkdown("<p>a \tb</p>")).toBe("a &#9;b");
  });

  it("are written as &#9; in a list item, where marked would read a tab as spaces", () => {
    expect(htmlToMarkdown("<ul><li><p>voce\ttre</p></li></ul>")).toMatch(/^-\s+voce&#9;tre$/);
  });

  it("are left alone in a code block", () => {
    expect(htmlToMarkdown('<pre><code>if x:\n\treturn</code></pre>')).toContain("if x:\n\treturn");
  });

  it("stay literal in inline code, where &#9; would be shown as it is", () => {
    expect(htmlToMarkdown("<p>usa <code>a \tx</code></p>")).toBe("usa `a \tx`");
  });
});

describe("tab characters loaded from Markdown", () => {
  it("survive in a paragraph, a heading, a list, a quote and a table", () => {
    const ed = open([
      "a\tb",
      "",
      "&#9;rientro",
      "",
      "## Titolo\tuno",
      "",
      "- voce&#9;uno",
      "",
      "> cit\tazione",
      "",
      "| x\ty | z |",
      "| --- | --- |",
      "| 1\t2 | 3 |",
    ].join("\n"));
    const text = ed.state.doc.textBetween(0, ed.state.doc.content.size, "|");
    expect(text).toContain("a\tb");
    expect(text).toContain("\trientro");
    expect(text).toContain("Titolo\tuno");
    expect(text).toContain("voce\tuno");
    expect(text).toContain("cit\tazione");
    expect(text).toContain("x\ty");
    expect(text).toContain("1\t2");
  });

  it("do not turn the soft line breaks of their paragraph into hard breaks", () => {
    const ed = open("a\tb\nc");
    expect(ed.state.doc.textContent).toBe("a\tb c");
    let breaks = 0;
    ed.state.doc.descendants((node) => {
      if (node.type.name === "hardBreak") breaks++;
    });
    expect(breaks).toBe(0);
  });

  it("in a tight list item with a nested list keep the item as it was", () => {
    const ed = open("- a&#9;b\n  - c");
    expect(ed.state.doc.firstChild!.firstChild!.firstChild!.textContent).toBe("a\tb");
  });

  it("leave the HTML of a document without tabs untouched", () => {
    expect(markdownToHtml("a\nb")).toBe("<p>a\nb</p>\n");
  });

  it("make the round trip editor → Markdown → editor", () => {
    const md = "&#9;Capitolo\tuno\n\n## Titolo\tdue\n\n- voce&#9;tre";
    const ed = open(md);
    const saved = htmlToMarkdown(ed.getHTML());
    expect(saved).toContain("&#9;Capitolo\tuno");
    expect(saved).toContain("## Titolo\tdue");
    expect(saved).toMatch(/-\s+voce&#9;tre/);
    const reopened = open(saved);
    expect(reopened.state.doc.textBetween(0, reopened.state.doc.content.size, "|")).toBe(
      ed.state.doc.textBetween(0, ed.state.doc.content.size, "|"),
    );
  });
});
