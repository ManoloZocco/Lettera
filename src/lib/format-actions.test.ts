import { afterEach, describe, expect, it } from "vitest";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { duplicateSelection, insertPlainText } from "./format-actions";

let editor: Editor | null = null;

afterEach(() => {
  editor?.destroy();
  editor = null;
});

function make(html: string): Editor {
  editor = new Editor({ extensions: [StarterKit], content: html });
  return editor;
}

/** Each top-level block as [type, text, bold?] so the shape is visible at a glance. */
function blocks(ed: Editor): Array<[string, string, boolean]> {
  const out: Array<[string, string, boolean]> = [];
  ed.state.doc.forEach((node) => {
    let bold = false;
    node.descendants((child) => {
      if (child.marks.some((m) => m.type.name === "bold")) bold = true;
    });
    out.push([node.type.name, node.textContent, bold]);
  });
  return out;
}

describe("insertPlainText", () => {
  it("il testo con tag HTML arriva come testo", () => {
    const ed = make("<p></p>");
    insertPlainText(ed, "<b>uno</b> <h1>due</h1>");
    expect(blocks(ed)).toEqual([["paragraph", "<b>uno</b> <h1>due</h1>", false]]);
  });

  it("ogni riga diventa un paragrafo, come in un normale incolla di testo", () => {
    const ed = make("<p></p>");
    insertPlainText(ed, "uno\r\ndue\n\ntre");
    expect(blocks(ed)).toEqual([
      ["paragraph", "uno", false],
      ["paragraph", "due", false],
      ["paragraph", "tre", false],
    ]);
  });

  it("una riga sola entra nel paragrafo dove si trova il cursore", () => {
    const ed = make("<p>ab</p>");
    ed.commands.setTextSelection(2);
    insertPlainText(ed, "XY");
    expect(blocks(ed)).toEqual([["paragraph", "aXYb", false]]);
  });
});

describe("duplicateSelection", () => {
  it("duplicare conserva la formattazione e i paragrafi", () => {
    const ed = make("<p><strong>uno</strong></p><p>due</p>");
    ed.commands.selectAll();
    duplicateSelection(ed);
    expect(blocks(ed)).toEqual([
      ["paragraph", "uno", true],
      ["paragraph", "due", false],
      ["paragraph", "uno", true],
      ["paragraph", "due", false],
    ]);
  });

  it("dentro un paragrafo la copia segue la selezione", () => {
    const ed = make("<p>xaby</p>");
    ed.commands.setTextSelection({ from: 2, to: 4 });
    duplicateSelection(ed);
    expect(blocks(ed)).toEqual([["paragraph", "xababy", false]]);
  });
});
