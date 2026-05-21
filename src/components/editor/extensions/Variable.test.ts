import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { describe, expect, it } from "vitest";
import { Variable } from "./Variable";

describe("TipTap Variable Extension", () => {
  it("should parse and render variable nodes correctly", () => {
    const editor = new Editor({
      element: document.createElement("div"),
      extensions: [StarterKit, Variable],
      content: '<span data-type="variable" data-key="protagonista">Artù</span>',
    });
    expect(editor.getHTML()).toContain('data-type="variable"');
    expect(editor.getHTML()).toContain('data-key="protagonista"');
    editor.destroy();
  });
});
