import { afterEach, describe, expect, it } from "vitest";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { Callout, CALLOUT_TYPES } from "./Callout";
import { htmlToMarkdown } from "@/lib/markdown";

let editor: Editor | null = null;

afterEach(() => {
  editor?.destroy();
  editor = null;
});

function mount(content: string): Editor {
  editor = new Editor({ element: document.createElement("div"), extensions: [StarterKit, Callout], content });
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
