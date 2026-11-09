import { afterEach, describe, expect, it } from "vitest";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { TextSelection } from "@tiptap/pm/state";
import { Variable } from "@/components/editor/extensions/Variable";
import { countCharacters, countWords, cursorLineCol, cursorLineColFromText, positionOfLine } from "./doc-stats";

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

describe("countWords / countCharacters", () => {
  // The whole-text count the incremental one replaces (TipTap's CharacterCount).
  const wholeWords = (ed: Editor) =>
    ed.state.doc.textBetween(0, ed.state.doc.content.size, " ", " ").split(" ").filter((w) => w !== "").length;
  const wholeChars = (ed: Editor) => ed.state.doc.textBetween(0, ed.state.doc.content.size, undefined, " ").length;

  it("conta come il testo intero, blocchi annidati e foglie comprese", () => {
    const ed = make(
      "<h1>Titolo  doppio</h1><p>uno <strong>due</strong>tre<br>quattro</p><hr>" +
        "<ul><li><p>cinque sei</p><ul><li><p>sette</p></li></ul></li></ul>" +
        "<blockquote><p>otto</p><p></p></blockquote><pre><code>nove dieci\nundici</code></pre><p></p>",
    );
    expect(countWords(ed.state.doc)).toBe(wholeWords(ed));
    expect(countCharacters(ed.state.doc)).toBe(wholeChars(ed));
  });

  it("resta giusto mentre si scrive", () => {
    const ed = make("<p>uno due</p><p>tre</p>");
    ed.commands.insertContentAt(4, " e mezzo");
    ed.commands.insertContentAt(ed.state.doc.content.size, "<p>quattro cinque</p>");
    expect(countWords(ed.state.doc)).toBe(wholeWords(ed));
    expect(countCharacters(ed.state.doc)).toBe(wholeChars(ed));
    expect(countWords(ed.state.doc)).toBe(7);
  });
});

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
  it("dà ovunque lo stesso risultato del conto sul testo intero", () => {
    const ed = make(
      "<h1>Titolo</h1><p>uno<br>due <strong>tre</strong></p><hr><ul><li><p>quattro</p><ul><li><p>cinque</p></li></ul></li></ul>" +
        "<blockquote><p>sei</p><p></p></blockquote><pre><code>a\nbb\n\nccc</code></pre><p>fine</p>",
    );
    for (let pos = 1; pos < ed.state.doc.content.size; pos++) {
      const state = ed.state.apply(ed.state.tr.setSelection(TextSelection.create(ed.state.doc, pos)));
      expect(cursorLineCol(state), `pos ${pos}`).toEqual(cursorLineColFromText(state));
    }
  });

  it("una variabile in linea non conta come a capo", () => {
    const ed = make('<p>prima <span data-type="variable" data-key="titolo"></span> dopo</p>');
    expect(lineColAt(ed, ed.state.doc.content.size - 1).line).toBe(1);
  });
});
