import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, describe, expect, it } from "vitest";

import { DialogueFocus, setDialogueFocusEnabled } from "./DialogueFocus";

function getDialogueDecorations(editor: Editor): string[] {
  const plugin = editor.state.plugins.find((p) => {
    const state = p.getState(editor.state) as unknown;
    return !!state && typeof (state as { find?: unknown }).find === "function";
  });
  if (!plugin) {
    throw new Error("dialogueFocus plugin not found");
  }

  const decorations = plugin.getState(editor.state);
  if (!decorations || typeof decorations.find !== "function") {
    throw new Error("dialogueFocus decorations not available");
  }

  return decorations
    .find()
    .map((decoration: { from: number; to: number }) =>
      editor.state.doc.textBetween(decoration.from, decoration.to, "\n", "\n"),
    );
}

describe("DialogueFocus", () => {
  let editor: Editor | null = null;

  afterEach(() => {
    editor?.destroy();
    editor = null;
  });

  it("highlights quoted dialogue and em-dash dialogue forms", () => {
    editor = new Editor({
      element: document.createElement("div"),
      extensions: [StarterKit, DialogueFocus],
      content: `
        <p>"È un piacere vederti"</p>
        <p>“È un piacere vederti”</p>
        <p>«È un piacere vederti»</p>
        <p>— È un piacere vederti!</p>
        <p>— È un piacere vederti! — disse Giorgio.</p>
      `,
    });

    setDialogueFocusEnabled(editor, true);

    expect(getDialogueDecorations(editor)).toEqual([
      '"È un piacere vederti"',
      "“È un piacere vederti”",
      "«È un piacere vederti»",
      "— È un piacere vederti!",
      "— È un piacere vederti!",
    ]);
  });

  it("highlights dialogue introduced by ASCII and em dashes after narration", () => {
    editor = new Editor({
      element: document.createElement("div"),
      extensions: [StarterKit, DialogueFocus],
      content: `
        <p>Giorgio disse: - È un piacere vederti! - disse Giorgio.</p>
        <p>Giorgio disse: — È un piacere vederti! — disse Giorgio.</p>
      `,
    });

    setDialogueFocusEnabled(editor, true);

    expect(getDialogueDecorations(editor)).toEqual([
      "- È un piacere vederti!",
      "— È un piacere vederti!",
    ]);
  });

  it("highlights colon-led dialogue only when the writing language matches", () => {
    editor = new Editor({
      element: document.createElement("div"),
      extensions: [
        StarterKit,
        DialogueFocus.configure({
          getWritingLanguage: () => "it",
        }),
      ],
      content: `<p>Giorgio disse: È un piacere vederti.</p>`,
    });

    setDialogueFocusEnabled(editor, true);

    expect(getDialogueDecorations(editor)).toEqual([
      "È un piacere vederti.",
    ]);
  });

  it("highlights language-specific reporting verbs in English and Spanish", () => {
    editor = new Editor({
      element: document.createElement("div"),
      extensions: [
        StarterKit,
        DialogueFocus.configure({
          getWritingLanguage: () => "en",
        }),
      ],
      content: `<p>He muttered: Hello there.</p>`,
    });

    setDialogueFocusEnabled(editor, true);

    expect(getDialogueDecorations(editor)).toEqual([
      "Hello there.",
    ]);

    editor.destroy();
    editor = new Editor({
      element: document.createElement("div"),
      extensions: [
        StarterKit,
        DialogueFocus.configure({
          getWritingLanguage: () => "es",
        }),
      ],
      content: `<p>Ella suspiró: Hola.</p>`,
    });

    setDialogueFocusEnabled(editor, true);

    expect(getDialogueDecorations(editor)).toEqual([
      "Hola.",
    ]);
  });
});
