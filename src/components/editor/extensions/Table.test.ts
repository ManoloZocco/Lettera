import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
import { describe, expect, it } from "vitest";
import { Table, TABLE_DEFAULTS } from "./Table";

function makeEditor(content?: string) {
  return new Editor({
    element: document.createElement("div"),
    extensions: [StarterKit, Table, TableRow, TableCell, TableHeader],
    content,
  });
}

describe("Table extension appearance attrs", () => {
  it("defaults every attr to TABLE_DEFAULTS and omits them from the serialized HTML", () => {
    const editor = makeEditor();
    editor.commands.insertTable({ rows: 2, cols: 2 });
    const attrs = editor.getAttributes("table");
    expect(attrs.padding).toBe(TABLE_DEFAULTS.padding);
    expect(attrs.lineHeight).toBe(TABLE_DEFAULTS.lineHeight);
    expect(attrs.borderStyle).toBe(TABLE_DEFAULTS.borderStyle);
    expect(attrs.borderColor).toBe(TABLE_DEFAULTS.borderColor);
    expect(attrs.borderWidth).toBe(TABLE_DEFAULTS.borderWidth);
    expect(attrs.align).toBe(TABLE_DEFAULTS.align);
    expect(attrs.valign).toBe(TABLE_DEFAULTS.valign);

    const html = editor.getHTML();
    expect(html).not.toContain("--table-padding");
    expect(html).not.toContain("--table-line-height");
    expect(html).not.toContain("data-border-style");
    expect(html).not.toContain("--table-border-color");
    expect(html).not.toContain("--table-border-width");
    expect(html).not.toContain("--table-align");
    expect(html).not.toContain("--table-valign");
    editor.destroy();
  });

  it("round-trips non-default values through data-*/style attributes", () => {
    const editor = makeEditor();
    editor.commands.insertTable({ rows: 2, cols: 2 });
    editor.chain().updateAttributes("table", {
      padding: 16,
      lineHeight: 1.8,
      borderStyle: "horizontal",
      borderColor: "#ff0000",
      borderWidth: 3,
      align: "center",
      valign: "bottom",
    }).run();

    const html = editor.getHTML();
    expect(html).toContain("--table-padding: 16px");
    expect(html).toContain("--table-line-height: 1.8");
    expect(html).toContain('data-border-style="horizontal"');
    expect(html).toContain("--table-border-color: #ff0000");
    expect(html).toContain("--table-border-width: 3px");
    expect(html).toContain("--table-align: center");
    expect(html).toContain("--table-valign: bottom");

    const reparsed = makeEditor(html);
    const attrs = reparsed.getAttributes("table");
    expect(attrs.padding).toBe(16);
    expect(attrs.lineHeight).toBe(1.8);
    expect(attrs.borderStyle).toBe("horizontal");
    expect(attrs.borderColor).toBe("#ff0000");
    expect(attrs.borderWidth).toBe(3);
    expect(attrs.align).toBe("center");
    expect(attrs.valign).toBe("bottom");
    editor.destroy();
    reparsed.destroy();
  });

  it("mirrors non-default appearance onto the live DOM via decorations", () => {
    const editor = makeEditor();
    editor.commands.insertTable({ rows: 2, cols: 2 });
    editor.chain().updateAttributes("table", {
      padding: 20,
      borderStyle: "none",
    }).run();

    const tableEl = editor.view.dom.querySelector("table") as HTMLTableElement;
    expect(tableEl.style.getPropertyValue("--table-padding")).toBe("20px");
    expect(tableEl.getAttribute("data-border-style")).toBe("none");
    editor.destroy();
  });

  it("keeps each table's look while typing around it, and drops it back to defaults", () => {
    const editor = makeEditor("<p>prima</p>");
    editor.commands.insertTable({ rows: 2, cols: 2 });
    editor.chain().updateAttributes("table", { padding: 20 }).run();
    // Typing before the table moves it: its decoration must follow.
    editor.commands.insertContentAt(1, "testo ");
    const tableEl = () => editor.view.dom.querySelector("table") as HTMLTableElement;
    expect(tableEl().style.getPropertyValue("--table-padding")).toBe("20px");

    editor.chain().updateAttributes("table", { padding: TABLE_DEFAULTS.padding }).run();
    expect(tableEl().style.getPropertyValue("--table-padding")).toBe("");
    editor.destroy();
  });

  it("no longer declares the old density/borders attrs", () => {
    const editor = makeEditor();
    editor.commands.insertTable({ rows: 1, cols: 1 });
    const attrs = editor.getAttributes("table");
    expect(attrs.density).toBeUndefined();
    expect(attrs.borders).toBeUndefined();
    editor.destroy();
  });
});
