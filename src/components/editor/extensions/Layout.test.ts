import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { LayoutRow } from "./LayoutRow";
import { LayoutColumn } from "./LayoutColumn";

describe("TipTap Layout Extensions", () => {
  it("should parse layout HTML nodes into Editor state correctly", () => {
    const html = `
      <div data-type="layout-row">
        <div data-type="layout-column" data-width="50%">
          <p>Colonna 1</p>
        </div>
        <div data-type="layout-column" data-width="50%">
          <p>Colonna 2</p>
        </div>
      </div>
    `;
    const editor = new Editor({
      element: document.createElement("div"),
      extensions: [StarterKit, LayoutRow, LayoutColumn],
      content: html,
    });

    const outputHtml = editor.getHTML();
    expect(outputHtml).toContain('data-type="layout-row"');
    expect(outputHtml).toContain('data-type="layout-column"');
    expect(outputHtml).toContain('data-width="50%"');
    expect(outputHtml).toContain('Colonna 1');
    expect(outputHtml).toContain('Colonna 2');
    editor.destroy();
  });

  it("should support insertLayout command to create a grid with columns", () => {
    const editor = new Editor({
      element: document.createElement("div"),
      extensions: [StarterKit, LayoutRow, LayoutColumn],
    });

    editor.commands.insertLayout(3);

    const html = editor.getHTML();
    expect(html).toContain('data-type="layout-row"');
    // It should have 3 columns
    const columnsCount = (html.match(/data-type="layout-column"/g) || []).length;
    expect(columnsCount).toBe(3);
    // Columns should have width set to approximately 33%
    expect(html).toContain('data-width="33%"');
    editor.destroy();
  });

  it("should render layout-row as a flex container so columns sit side by side", () => {
    const css = readFileSync(
      path.resolve(__dirname, "../../../styles/globals.css"),
      "utf-8"
    );
    const ruleMatch = css.match(/\.tiptap\s+\.lettera-layout-row\s*\{([^}]*)\}/);
    expect(ruleMatch, "expected a .tiptap .lettera-layout-row CSS rule to exist").not.toBeNull();
    expect(ruleMatch![1]).toMatch(/display:\s*flex/);
  });
});
