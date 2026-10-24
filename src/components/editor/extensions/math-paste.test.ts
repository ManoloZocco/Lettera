import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, describe, expect, it } from "vitest";
import { MathBlock } from "./MathBlock";
import { MathInline } from "./MathInline";

let editor: Editor | null = null;

afterEach(() => {
  editor?.destroy();
  editor = null;
});

function createEditor() {
  editor = new Editor({
    element: document.createElement("div"),
    extensions: [StarterKit, MathBlock, MathInline],
    content: "<p></p>",
    autofocus: "start",
  });
  return editor;
}

function paste(ed: Editor, text: string) {
  // jsdom has no DataTransfer constructor — a minimal getData()-shaped
  // object is all ProseMirror's clipboard handling actually reads.
  const clipboardData = {
    getData: (type: string) => (type === "text/plain" ? text : ""),
    types: ["text/plain"],
    files: [] as unknown as FileList,
  };
  // jsdom doesn't implement ClipboardEvent either — a plain Event with a
  // clipboardData property tacked on is enough for ProseMirror's handler.
  const event = new Event("paste", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", { value: clipboardData });
  ed.view.dom.dispatchEvent(event);
}

describe("math paste rules — inline vs. display promotion", () => {
  it("wraps a $...$ delimited equation as an inline node", () => {
    const ed = createEditor();
    paste(ed, "riferimento a $CO_2$ nel testo");
    const json = ed.getJSON();
    const mathNodes = JSON.stringify(json).match(/"mathInline"/g);
    expect(mathNodes?.length).toBe(1);
    expect(json.content?.length).toBe(1); // still one paragraph, not split
  });

  it("promotes a bare full equation (containing '=') to its own centered mathBlock paragraph", () => {
    const ed = createEditor();
    paste(
      ed,
      "il fattore di emissione: E = AD \\times FE dato dell'attività"
    );
    const json = ed.getJSON();
    const types = json.content?.map((n) => n.type);
    expect(types).toContain("mathBlock");
    // Should have split into (at least) a paragraph before, the mathBlock,
    // and a paragraph after — not one paragraph containing raw text.
    expect((types?.length ?? 0)).toBeGreaterThanOrEqual(3);

    const blockNode = json.content?.find((n) => n.type === "mathBlock");
    const blockText = blockNode?.content?.[0] as { text?: string } | undefined;
    expect(blockText?.text).toBe("E = AD \\times FE");

    const before = json.content?.[0];
    expect(before?.type).toBe("paragraph");
    expect(JSON.stringify(before)).toContain("il fattore di emissione:");

    const after = json.content?.[json.content.length - 1];
    expect(JSON.stringify(after)).toContain("dato dell'attività");
  });

  it("keeps a bare non-equation reference (no '=') inline, not promoted to a block", () => {
    const ed = createEditor();
    paste(ed, "variazione di suolo (\\Delta C_{CONVERSION}) descritta qui");
    const json = ed.getJSON();
    const types = json.content?.map((n) => n.type);
    expect(types).toEqual(["paragraph"]);
    expect(JSON.stringify(json)).toContain("mathInline");
  });
});

describe("math paste rules — dollar prices", () => {
  it("incollare un prezzo non crea una formula", () => {
    const ed = createEditor();
    paste(ed, "Costa 5$ oggi e 10$ domani.");
    expect(JSON.stringify(ed.getJSON())).not.toContain("mathInline");
    expect(ed.state.doc.textContent).toBe("Costa 5$ oggi e 10$ domani.");
  });

  it("una formula vera accanto al testo resta una formula", () => {
    const ed = createEditor();
    paste(ed, "area $x^2$ qui");
    const inline: string[] = [];
    ed.state.doc.descendants((node) => {
      if (node.type.name === "mathInline") inline.push(node.textContent);
    });
    expect(inline).toEqual(["x^2"]);
  });
});
