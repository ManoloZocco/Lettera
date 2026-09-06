import { describe, it, expect, afterEach } from "vitest";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import { EditorState, Selection } from "@tiptap/pm/state";

describe("Subscript & Superscript shortcuts verification", () => {
  it("verifies that extending Subscript and Superscript disables Mod-, and Mod-.", () => {
    const CustomSubscript = Subscript.extend({
      addKeyboardShortcuts() {
        return {};
      },
    });
    const CustomSuperscript = Superscript.extend({
      addKeyboardShortcuts() {
        return {};
      },
    });

    const editor = new Editor({
      extensions: [StarterKit, CustomSubscript, CustomSuperscript],
      content: "<p>Hello</p>",
    });

    // Check keyboard shortcuts registered in the editor
    const subExt = editor.extensionManager.extensions.find((ext) => ext.name === "subscript");
    const subShortcutsFn = subExt?.config.addKeyboardShortcuts as ((this: { editor: typeof editor }) => Record<string, unknown>) | undefined;
    const keyboardShortcuts = subShortcutsFn?.call({ editor });

    expect(keyboardShortcuts).toEqual({});

    const supExt = editor.extensionManager.extensions.find((ext) => ext.name === "superscript");
    const supShortcutsFn = supExt?.config.addKeyboardShortcuts as ((this: { editor: typeof editor }) => Record<string, unknown>) | undefined;
    const superShortcuts = supShortcutsFn?.call({ editor });

    expect(superShortcuts).toEqual({});

    editor.destroy();
  });
});

describe("Empty document caret and click verification", () => {
  let editor: Editor | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(() => {
    editor?.destroy();
    container?.remove();
    editor = null;
    container = null;
  });

  it("ensures handleClick in empty document clamps selection to pos 1", () => {
    container = document.createElement("div");
    document.body.appendChild(container);

    let clickHandled = false;

    editor = new Editor({
      element: container,
      extensions: [StarterKit],
      content: "<p></p>",
      editorProps: {
        handleClick: (view, _pos, _event) => {
          if (view.state.doc.textContent.trim() === "" && view.state.doc.childCount <= 1) {
            const tr = view.state.tr.setSelection(Selection.atStart(view.state.doc));
            view.dispatch(tr);
            view.focus();
            clickHandled = true;
            return true;
          }
          return false;
        },
      },
    });

    // Simulate clicking in empty document
    const handled = editor.view.props.handleClick?.(editor.view, 2, new MouseEvent("click"));
    expect(handled).toBe(true);
    expect(clickHandled).toBe(true);
    expect(editor.state.selection.from).toBe(1);
    expect(editor.state.selection.to).toBe(1);

    // Typing at this position must NOT create a second paragraph
    editor.commands.insertContent("Ciao come stai?");
    expect(editor.state.doc.childCount).toBe(1);
    expect(editor.state.doc.child(0).textContent).toBe("Ciao come stai?");
    expect(editor.getHTML()).toBe("<p>Ciao come stai?</p>");
  });

  it("handles blank sheet state reset with focus at start", () => {
    container = document.createElement("div");
    document.body.appendChild(container);

    editor = new Editor({
      element: container,
      extensions: [StarterKit],
      content: "<p>Old document content</p>",
    });

    expect(editor.state.doc.textContent).toBe("Old document content");

    // Switch to blank tab
    const emptyState = EditorState.create({
      schema: editor.schema,
      plugins: editor.state.plugins,
    });
    editor.view.updateState(emptyState);

    // Document is empty
    expect(editor.isEmpty).toBe(true);
    expect(editor.state.selection.from).toBe(1);

    // Type first character
    editor.commands.insertContent("c");
    expect(editor.state.doc.childCount).toBe(1);
    expect(editor.state.doc.child(0).textContent).toBe("c");

    // Type remainder
    editor.commands.insertContent("iao come stai?");
    expect(editor.state.doc.childCount).toBe(1);
    expect(editor.state.doc.child(0).textContent).toBe("ciao come stai?");
  });
});
