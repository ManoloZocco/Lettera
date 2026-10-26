import { afterEach, describe, expect, it, vi } from "vitest";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { MathInline } from "./MathInline";
import { MathBlock } from "./MathBlock";
import { MermaidDiagram } from "./MermaidDiagram";

vi.mock("mermaid", () => ({
  default: { initialize: vi.fn(), render: vi.fn(async () => ({ svg: "<svg></svg>" })) },
}));

let editor: Editor | null = null;

afterEach(() => {
  editor?.destroy();
  editor = null;
});

function mount(content: string): Editor {
  editor = new Editor({
    element: document.createElement("div"),
    extensions: [StarterKit, MathInline, MathBlock, MermaidDiagram],
    content,
  });
  return editor;
}

/** Types `text` into the source field one character at a time, as the user does. */
function typeInto(field: HTMLElement, text: string) {
  for (const ch of text) {
    field.textContent = (field.textContent ?? "") + ch;
    field.dispatchEvent(new Event("input"));
  }
}

function sourceOf(ed: Editor, type: string): string[] {
  const found: string[] = [];
  ed.state.doc.descendants((node) => {
    if (node.type.name === type) found.push(node.textContent);
  });
  return found;
}

describe("i campi del codice di formule e diagrammi", () => {
  it("allungare una formula in linea non duplica il testo", () => {
    const ed = mount('<p>Energia <span data-type="math-inline">E=mc^2</span> ok</p>');
    const field = ed.view.dom.querySelector<HTMLElement>(".lettera-math-inline-input")!;
    typeInto(field, "+1x");
    expect(sourceOf(ed, "mathInline")).toEqual(["E=mc^2+1x"]);
    expect(ed.state.doc.textContent).toBe("Energia E=mc^2+1x ok");
  });

  it("scrivere in una formula a blocco vuota non duplica il testo", () => {
    const ed = mount('<div data-type="math-block"></div>');
    const field = ed.view.dom.querySelector<HTMLElement>(".lettera-math-input")!;
    typeInto(field, "abc");
    expect(sourceOf(ed, "mathBlock")).toEqual(["abc"]);
  });

  it("accorciare il codice di un diagramma lo accorcia davvero", () => {
    const ed = mount('<div data-type="mermaid-diagram"><pre><code>graph TD; A--&gt;B</code></pre></div>');
    const field = ed.view.dom.querySelector<HTMLElement>(".lettera-mermaid-input")!;
    typeInto(field, "--&gt;C".replace("&gt;", ">"));
    field.textContent = "graph TD";
    field.dispatchEvent(new Event("input"));
    expect(sourceOf(ed, "mermaidDiagram")).toEqual(["graph TD"]);
  });

  it("i tasti premuti nel campo restano al campo", () => {
    const ed = mount('<p>Sopra</p><div data-type="math-block">x^2</div>');
    const field = ed.view.dom.querySelector<HTMLElement>(".lettera-math-input")!;
    const view = ed.view as unknown as { docView: { children: { stopEvent: (e: Event) => boolean }[] } };
    const event = new KeyboardEvent("keydown", { key: "Backspace", bubbles: true });
    Object.defineProperty(event, "target", { value: field });
    expect(view.docView.children[1]!.stopEvent(event)).toBe(true);
  });

  it("Annulla rimette il codice anche nel campo", () => {
    const ed = mount('<div data-type="math-block">x</div>');
    const field = ed.view.dom.querySelector<HTMLElement>(".lettera-math-input")!;
    typeInto(field, "^2");
    ed.commands.undo();
    expect(sourceOf(ed, "mathBlock")).toEqual(["x"]);
    expect(field.textContent).toBe("x");
  });

  it("Inserisci formula in linea inserisce una formula, con la selezione come codice", () => {
    const ed = mount("<p>Vale a+b in tutti i casi</p>");
    ed.commands.setTextSelection({ from: 6, to: 9 });
    expect(ed.commands.setMathInline()).toBe(true);
    expect(sourceOf(ed, "mathInline")).toEqual(["a+b"]);
    expect(ed.state.doc.textContent).toBe("Vale a+b in tutti i casi");
  });

  it("Inserisci formula in linea senza selezione inserisce una formula vuota", () => {
    const ed = mount("<p>Vale</p>");
    ed.commands.setTextSelection(5);
    expect(ed.commands.setMathInline()).toBe(true);
    expect(sourceOf(ed, "mathInline")).toEqual([""]);
  });
});
