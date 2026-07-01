// src/lib/export.test.ts
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { TableRow } from "@tiptap/extension-table-row";
import { describe, expect, it } from "vitest";
import { Table } from "@/components/editor/extensions/Table";
import { TableCell } from "@/components/editor/extensions/TableCell";
import { TableHeader } from "@/components/editor/extensions/TableHeader";
import { exportHtml } from "./export";

function makeEditorWithTable() {
  const editor = new Editor({
    element: document.createElement("div"),
    extensions: [StarterKit, Table, TableRow, TableCell, TableHeader],
  });
  editor.commands.insertTable({ rows: 1, cols: 1 });
  editor.chain().updateAttributes("table", { padding: 20, borderStyle: "none" }).run();
  return editor;
}

describe("exportHtml table stylesheet", () => {
  it("uses data-border-style (not the removed data-borders) and var()-based sizing", () => {
    const editor = makeEditorWithTable();
    const html = exportHtml(editor, "Test");
    expect(html).toContain('table[data-border-style="horizontal"]');
    expect(html).toContain('table[data-border-style="none"]');
    expect(html).not.toContain("data-density");
    expect(html).not.toContain("data-borders=");
    expect(html).toContain("var(--table-padding");
    editor.destroy();
  });

  it("embeds the table's own inline custom properties from getHTML()", () => {
    const editor = makeEditorWithTable();
    const html = exportHtml(editor, "Test");
    expect(html).toContain("--table-padding: 20px");
    expect(html).toContain('data-border-style="none"');
    editor.destroy();
  });
});
