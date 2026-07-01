import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { describe, expect, it } from "vitest";
import { Table } from "./Table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "./TableCell";
import { TableHeader } from "./TableHeader";

function makeEditor() {
  return new Editor({
    element: document.createElement("div"),
    extensions: [StarterKit, Table, TableRow, TableCell, TableHeader],
  });
}

describe("TableCell/TableHeader backgroundColor persistence", () => {
  it("persists backgroundColor across undo/redo (regression test for the original bug)", () => {
    const editor = makeEditor();
    // withHeaderRow: false — otherwise the single row becomes a tableHeader
    // cell instead of a tableCell, and the selection after insertTable
    // would land in the header cell, not the plain cell this test targets.
    editor.commands.insertTable({ rows: 1, cols: 1, withHeaderRow: false });
    editor.chain().focus().setCellAttribute("backgroundColor", "var(--secondary)").run();

    expect(editor.getAttributes("tableCell").backgroundColor).toBe("var(--secondary)");

    // Force a fresh node.type.create() cycle the way undo/redo replay does:
    // re-parse the serialized HTML and confirm the attribute survives.
    const html = editor.getHTML();
    expect(html).toContain("background-color: var(--secondary)");

    const reparsed = new Editor({
      element: document.createElement("div"),
      extensions: [StarterKit, Table, TableRow, TableCell, TableHeader],
      content: html,
    });
    expect(reparsed.getAttributes("tableCell").backgroundColor).toBe("var(--secondary)");

    editor.destroy();
    reparsed.destroy();
  });

  it("defaults backgroundColor to null and omits the style when unset", () => {
    const editor = makeEditor();
    editor.commands.insertTable({ rows: 1, cols: 1, withHeaderRow: false });
    expect(editor.getAttributes("tableCell").backgroundColor).toBeNull();
    expect(editor.getHTML()).not.toContain("background-color");
    editor.destroy();
  });
});
