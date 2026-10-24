import { afterEach, describe, expect, it } from "vitest";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { TextSelection } from "@tiptap/pm/state";
import { Variable } from "@/components/editor/extensions/Variable";
import { cursorLineCol, positionOfLine } from "./doc-stats";

let editor: Editor | null = null;

afterEach(() => {
  editor?.destroy();
  editor = null;
});

function make(html: string): Editor {
  editor = new Editor({ extensions: [StarterKit, Variable], content: html });
  return editor;
}

/** Line and column the status bar would show with the cursor at `pos`. */
function lineColAt(ed: Editor, pos: number) {
  const state = ed.state.apply(ed.state.tr.setSelection(TextSelection.create(ed.state.doc, pos)));
  return cursorLineCol(state);
}

describe("positionOfLine", () => {
  it("trova l'inizio di ogni paragrafo", () => {
    const ed = make("<p>uno</p><p>due</p><p>tre</p>");
    expect(positionOfLine(ed.state.doc, 1)).toBe(1);
    expect(positionOfLine(ed.state.doc, 2)).toBe(6);
    expect(positionOfLine(ed.state.doc, 3)).toBe(11);
  });

  it("oltre l'ultima riga si ferma all'ultima", () => {
    const ed = make("<p>uno</p><p>due</p><p>tre</p>");
    expect(positionOfLine(ed.state.doc, 9)).toBe(11);
  });

  it("un a capo forzato apre una riga nuova", () => {
    const ed = make("<p>uno<br>due</p>");
    expect(positionOfLine(ed.state.doc, 2)).toBe(5);
  });

  it("è la riga che mostra la barra di stato", () => {
    const ed = make("<p>uno</p><ul><li><p>due</p></li></ul><p>tre<br>quattro</p>");
    for (const line of [1, 2, 3, 4]) {
      expect(lineColAt(ed, positionOfLine(ed.state.doc, line))).toEqual({ line, col: 1 });
    }
  });
});

describe("cursorLineCol", () => {
  it("una variabile in linea non conta come a capo", () => {
    const ed = make('<p>prima <span data-type="variable" data-key="titolo"></span> dopo</p>');
    expect(lineColAt(ed, ed.state.doc.content.size - 1).line).toBe(1);
  });
});
