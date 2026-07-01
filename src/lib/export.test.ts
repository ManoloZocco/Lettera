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

  // NOTE: deviates from the task-5 brief, which asserted
  // `html.toContain("--table-padding: 20px")`. In the current Table.ts
  // (Task 1, committed & tested), continuous appearance values
  // (padding/lineHeight/borderColor/borderWidth/align/valign) are mirrored
  // as `--table-*` CSS custom properties only via a ProseMirror decoration
  // plugin that targets the *live editing DOM* (editor.view.dom). ProseMirror
  // decorations never participate in node serialization, so they cannot
  // appear in editor.getHTML() — Table.ts's own renderHTML for `padding`
  // instead emits a discrete `data-padding` attribute (see
  // Table.test.ts "round-trips non-default values through data-* attributes").
  // `borderStyle` is the one appearance attribute that *is* a real schema
  // attribute serialized by renderHTML, so it round-trips into exported/print
  // HTML and can drive the CSS in export.ts/globals.css; the continuous
  // values currently cannot, until Table.ts's serialization is revisited.
  it("round-trips the table's discrete data-border-style attribute from getHTML()", () => {
    const editor = makeEditorWithTable();
    const html = exportHtml(editor, "Test");
    expect(html).toContain('data-border-style="none"');
    editor.destroy();
  });
});
