import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { EditorState } from "@codemirror/state";
import { EditorView as CodeMirrorView } from "@codemirror/view";
import { codeMirrorKeySink, mayTakeCaret, proseMirrorKeySink, replayEarlyKeys, takeEarlyKeys } from "./early-keys";

// public/boot.js starts keeping keys as soon as the page exists; the editor
// takes them when it is ready.
const bootScript = readFileSync(path.resolve(__dirname, "../../public/boot.js"), "utf8");

function press(key: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  document.body.dispatchEvent(event);
  return event;
}

describe("keys typed before the editor exists", () => {
  beforeEach(() => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query }));
    new Function(bootScript)();
  });
  afterEach(() => {
    takeEarlyKeys();
    vi.unstubAllGlobals();
    history.replaceState(null, "", "/");
  });

  it("are kept in order, Enter and Backspace included", () => {
    for (const k of ["C", "i", "a", "o", " ", "Enter", "x", "Backspace", "è", "«"]) {
      expect(press(k).defaultPrevented).toBe(true);
    }
    expect(takeEarlyKeys()).toEqual(["C", "i", "a", "o", " ", "Enter", "x", "Backspace", "è", "«"]);
  });

  it("leave shortcuts, navigation and dead keys alone", () => {
    expect(press("k", { metaKey: true }).defaultPrevented).toBe(false);
    expect(press("s", { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(press("Tab").defaultPrevented).toBe(false);
    expect(press("ArrowLeft").defaultPrevented).toBe(false);
    expect(press("Dead").defaultPrevented).toBe(false);
    expect(takeEarlyKeys()).toEqual([]);
  });

  it("are given only once, and later keys go where they would go anyway", () => {
    press("a");
    expect(takeEarlyKeys()).toEqual(["a"]);
    expect(press("b").defaultPrevented).toBe(false);
    expect(takeEarlyKeys()).toEqual([]);
  });

  it("are not taken in the Settings window", () => {
    takeEarlyKeys();
    history.replaceState(null, "", "/?window=settings");
    new Function(bootScript)();
    expect(press("a").defaultPrevented).toBe(false);
    expect(takeEarlyKeys()).toEqual([]);
  });
});

describe("replaying them", () => {
  it("into the Markdown editor, through its own input rules and keys", () => {
    const editor = new Editor({ extensions: [StarterKit.configure({ trailingNode: false })], content: "<p></p>" });
    try {
      replayEarlyKeys(["#", " ", "T", "i", "Enter", "a", "b", "Backspace", "c"], proseMirrorKeySink(editor.view));
      expect(editor.getHTML()).toBe("<h1>Ti</h1><p>ac</p>");
    } finally {
      editor.destroy();
    }
  });

  it("Backspace at the start of a paragraph joins it to the one before, as on a real key press", () => {
    const editor = new Editor({ extensions: [StarterKit.configure({ trailingNode: false })], content: "<p></p>" });
    try {
      replayEarlyKeys(["a", "Enter", "Backspace", "b"], proseMirrorKeySink(editor.view));
      expect(editor.getHTML()).toBe("<p>ab</p>");
    } finally {
      editor.destroy();
    }
  });

  it("into the code view, as plain text", () => {
    const view = new CodeMirrorView({ state: EditorState.create({ doc: "" }) });
    try {
      replayEarlyKeys(["#", " ", "x", "Enter", "y", "z", "Backspace"], codeMirrorKeySink(view));
      expect(view.state.doc.toString()).toBe("# x\ny");
    } finally {
      view.destroy();
    }
  });
});

// A view that just opened takes the caret, and with it the kept keys, unless
// the user is typing somewhere else. TipTap may have put the caret in first:
// that view still gets the keys.
describe("mayTakeCaret", () => {
  let view: HTMLDivElement;
  let field: HTMLInputElement;

  beforeEach(() => {
    view = document.createElement("div");
    view.contentEditable = "true";
    view.appendChild(document.createElement("p"));
    field = document.createElement("input");
    document.body.append(view, field);
  });

  afterEach(() => {
    view.remove();
    field.remove();
  });

  it("when nothing has the caret", () => {
    (document.activeElement as HTMLElement | null)?.blur();
    expect(mayTakeCaret(view)).toBe(true);
  });

  it("when the view has it already", () => {
    view.focus();
    expect(mayTakeCaret(view)).toBe(true);
  });

  it("not away from a field the user is typing in", () => {
    field.focus();
    expect(mayTakeCaret(view)).toBe(false);
  });
});
