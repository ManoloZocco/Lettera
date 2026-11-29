import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, describe, expect, it } from "vitest";

import { FocusedBlock } from "./FocusedBlock";

describe("FocusedBlock", () => {
  let editor: Editor | null = null;
  afterEach(() => {
    editor?.destroy();
    editor = null;
  });

  const marked = () => [...editor!.view.dom.querySelectorAll(".has-focus")].map((el) => el.textContent);

  it("marks the block with the caret even when the editor has no keyboard focus", () => {
    editor = new Editor({
      extensions: [StarterKit, FocusedBlock],
      content: "<p>First.</p><p>Second, with the caret.</p><blockquote><p>Third.</p></blockquote>",
    });
    editor.commands.setTextSelection(12);
    expect(editor.isFocused).toBe(false);
    expect(marked()).toEqual(["Second, with the caret."]);

    let third = 0;
    editor.state.doc.descendants((node, pos) => {
      if (node.isText && node.text === "Third.") third = pos + 2;
    });
    editor.commands.setTextSelection(third);
    expect(marked()).toEqual(["Third."]);
  });
});
