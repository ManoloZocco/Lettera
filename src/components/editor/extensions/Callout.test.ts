import { afterEach, describe, expect, it } from "vitest";
import { Editor, type Extensions } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { Callout, CALLOUT_TYPES } from "./Callout";
import { htmlToMarkdown } from "@/lib/markdown";
import { createDocumentExtensions } from "../document-extensions";

let editor: Editor | null = null;

afterEach(() => {
  editor?.destroy();
  editor = null;
});

function mount(content: string, extensions: Extensions = [StarterKit, Callout]): Editor {
  editor = new Editor({ element: document.createElement("div"), extensions, content });
  return editor;
}

function calloutTypes(ed: Editor): string[] {
  const types: string[] = [];
  ed.state.doc.descendants((node) => {
    if (node.type.name === "callout") types.push(node.attrs.type as string);
  });
  return types;
}

describe("i tipi dei callout", () => {
  it("fuori da un callout ne crea uno del tipo scelto", () => {
    const ed = mount("<p>Ricordati il finale.</p>");
    ed.commands.setTextSelection(3);
    expect(ed.commands.setCalloutType("tip")).toBe(true);
    expect(calloutTypes(ed)).toEqual(["tip"]);
  });

  it("dentro un callout ne cambia il tipo senza annidarne un altro", () => {
    const ed = mount('<div data-type="callout" data-callout-type="info"><p>Attenzione al ritmo.</p></div>');
    ed.commands.setTextSelection(4);
    expect(ed.commands.setCalloutType("warning")).toBe(true);
    expect(calloutTypes(ed)).toEqual(["warning"]);
  });

  it("toggleCallout (⌘⇧C) toglie il callout qualunque sia il tipo", () => {
    for (const type of CALLOUT_TYPES) {
      const ed = mount(`<div data-type="callout" data-callout-type="${type}"><p>Testo</p></div>`);
      ed.commands.setTextSelection(4);
      expect(ed.commands.toggleCallout({ type: "info" })).toBe(true);
      expect(calloutTypes(ed)).toEqual([]);
      ed.destroy();
      editor = null;
    }
  });

  it("ogni tipo si salva nel Markdown", () => {
    for (const type of CALLOUT_TYPES) {
      const ed = mount("<p>Testo</p>");
      ed.commands.setTextSelection(2);
      ed.commands.setCalloutType(type);
      expect(htmlToMarkdown(ed.getHTML())).toContain(`> [!${type}]`);
      ed.destroy();
      editor = null;
    }
  });
});

describe("uscire da un callout con la tastiera", () => {
  /** The real editor setup: which keymap answers first depends on it. */
  const mountDocument = (content: string) =>
    mount(content, createDocumentExtensions({ placeholder: "", calloutExitHint: "Invio per uscire dal riquadro" }));

  function press(ed: Editor, key: string, mod = false): boolean {
    const mac = /Mac|iPhone|iPad/.test(navigator.platform);
    const event = new KeyboardEvent("keydown", { key, metaKey: mod && mac, ctrlKey: mod && !mac, bubbles: true });
    return ed.view.someProp("handleKeyDown", (handle) => handle(ed.view, event)) ?? false;
  }

  function cursorOutside(ed: Editor): boolean {
    return !ed.isActive("callout") && ed.state.selection.$from.parent.type.name === "paragraph";
  }

  const ERRORE = '<div data-type="callout" data-callout-type="error"><p>Errore!</p></div>';

  it("Invio sulla riga vuota in fondo esce senza lasciare una riga vuota in più", () => {
    const ed = mountDocument(ERRORE);
    ed.commands.setTextSelection(9); // dopo «Errore!»
    press(ed, "Enter");
    expect(ed.isActive("callout")).toBe(true);
    press(ed, "Enter");
    expect(cursorOutside(ed)).toBe(true);
    ed.commands.insertContent("dopo");
    expect(ed.getHTML()).toMatch(/<p>Errore!<\/p><\/div><p>dopo<\/p>$/);
  });

  it("Invio su una riga vuota in mezzo resta nel callout", () => {
    const ed = mountDocument('<div data-type="callout" data-callout-type="info"><p>Uno</p><p></p><p>Due</p></div>');
    ed.commands.setTextSelection(7); // la riga vuota
    press(ed, "Enter");
    expect(ed.isActive("callout")).toBe(true);
  });

  it("⌘↩ porta sotto il callout da qualunque riga", () => {
    const ed = mountDocument(`${ERRORE}<p>Già scritto</p>`);
    ed.commands.setTextSelection(4); // dentro «Errore!»
    expect(press(ed, "Enter", true)).toBe(true);
    expect(cursorOutside(ed)).toBe(true);
    ed.commands.insertContent("nuovo");
    expect(ed.getHTML()).toContain("<p>Errore!</p></div><p>nuovo</p><p>Già scritto</p>");
  });

  it("⌘↩ usa la riga vuota che c'è già sotto, senza aggiungerne", () => {
    const ed = mountDocument(`${ERRORE}<p></p>`);
    ed.commands.setTextSelection(4);
    press(ed, "Enter", true);
    expect(ed.state.doc.childCount).toBe(2);
    expect(cursorOutside(ed)).toBe(true);
  });

  it("⌘↩ fuori da un callout lascia l'a capo", () => {
    const ed = mountDocument("<p>Riga</p>");
    ed.commands.setTextSelection(3);
    press(ed, "Enter", true);
    expect(ed.getHTML()).toContain("<br>");
  });

  it("Backspace sulla riga vuota in fondo la cancella e torna alla fine del testo", () => {
    const ed = mountDocument(ERRORE);
    ed.commands.setTextSelection(9);
    press(ed, "Enter");
    press(ed, "Backspace");
    expect(ed.isActive("callout")).toBe(true);
    expect(ed.getHTML()).toContain("<p>Errore!</p></div>");
    expect(ed.state.selection.from).toBe(9);
  });

  it("il suggerimento compare solo sulla riga vuota in fondo", () => {
    const ed = mountDocument(ERRORE);
    const hint = () => ed.view.dom.querySelector(".lettera-callout-exit-hint");
    ed.commands.setTextSelection(9);
    expect(hint()).toBeNull();
    press(ed, "Enter");
    expect(hint()?.getAttribute("data-placeholder")).toBe("Invio per uscire dal riquadro");
    ed.commands.insertContent("x");
    expect(hint()).toBeNull();
  });
});
