import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { useAppStore } from "@/stores/app-store";
import { AutoCloseBrackets, SmartTypography } from "./EditorPreferences";

let editor: Editor;

/** Types `text` the way the browser does: through handleTextInput, then insert. */
function type(text: string) {
  for (const ch of text) {
    const { from, to } = editor.state.selection;
    const handled = editor.view.someProp("handleTextInput", (f) =>
      f(editor.view, from, to, ch, () => editor.state.tr.insertText(ch, from, to)),
    );
    if (!handled) editor.view.dispatch(editor.state.tr.insertText(ch, from, to));
  }
}

function setPrefs(smartTypography: boolean, autoCloseBrackets: boolean) {
  useAppStore.setState((s) => ({ settings: { ...s.settings, smartTypography, autoCloseBrackets } }));
}

beforeEach(() => {
  editor = new Editor({ extensions: [StarterKit, SmartTypography, AutoCloseBrackets], content: "<p></p>" });
  editor.commands.focus("end");
});

afterEach(() => editor.destroy());

describe("smart typography setting", () => {
  it("turns -- into an em dash when on", () => {
    setPrefs(true, false);
    type("a -- b");
    expect(editor.getText()).toBe("a — b");
  });

  it("leaves the text alone when off", () => {
    setPrefs(false, false);
    type("a -- b");
    expect(editor.getText()).toBe("a -- b");
  });
});

describe("auto-close brackets setting", () => {
  it("adds and steps over the closer", () => {
    setPrefs(false, true);
    type("f(x)");
    expect(editor.getText()).toBe("f(x)");
    type("(");
    expect(editor.getText()).toBe("f(x)()");
    expect(editor.state.selection.from).toBe(6);
  });

  it("does nothing when off", () => {
    setPrefs(false, false);
    type("(");
    expect(editor.getText()).toBe("(");
  });

  it("does not pair before a word", () => {
    setPrefs(false, true);
    type("parola");
    editor.commands.setTextSelection(1);
    type("(");
    expect(editor.getText()).toBe("(parola");
  });
});
