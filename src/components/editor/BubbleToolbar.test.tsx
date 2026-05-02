import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, describe, expect, it } from "vitest";

import { BubbleToolbar } from "./BubbleToolbar";

describe("BubbleToolbar", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(() => {
    if (root) {
      act(() => {
        root?.unmount();
      });
    }
    container?.remove();
    root = null;
    container = null;
  });

  it("does not read editor.view.dom while the editor view is unavailable", () => {
    const editor = new Editor({
      extensions: [StarterKit],
      content: "<p>Hello</p>",
    });
    editor.unmount();

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    expect(() => {
      act(() => {
        root?.render(<BubbleToolbar editor={editor} />);
      });
    }).not.toThrow();

    editor.destroy();
  });
});
