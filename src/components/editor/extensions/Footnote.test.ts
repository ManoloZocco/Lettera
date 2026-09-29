import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Superscript from "@tiptap/extension-superscript";
import { describe, expect, it } from "vitest";
import { htmlToMarkdown, markdownToHtml } from "@/lib/markdown";
import { FootnoteContent, FootnoteRef } from "./Footnote";

describe("FootnoteRef parsing", () => {
  // The editor registers Superscript too, whose plain `sup` rule used to win.
  const load = (md: string) =>
    new Editor({
      element: document.createElement("div"),
      extensions: [StarterKit, Superscript, FootnoteRef, FootnoteContent],
      content: markdownToHtml(md),
    });

  it("loads a reference as a footnote node, not as a superscript number", () => {
    const editor = load("Testo[^1].\n\n[^1]: Nota.");
    const inline = editor.getJSON().content![0]!.content!;
    expect(inline.some((n) => n.type === "footnoteRef")).toBe(true);
    expect(inline.some((n) => n.marks?.some((m) => m.type === "superscript"))).toBe(false);
    editor.destroy();
  });

  it("saves a reference back as [^1] and leaves ordinary superscript alone", () => {
    const editor = load("Testo[^1] e x^2^.\n\n[^1]: Nota.");
    expect(htmlToMarkdown(editor.getHTML())).toBe("Testo[^1] e x^2^.\n\n[^1]: Nota.");
    editor.destroy();
  });
});
