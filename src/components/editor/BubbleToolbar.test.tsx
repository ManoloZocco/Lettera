import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Highlight from "@tiptap/extension-highlight";
import Superscript from "@tiptap/extension-superscript";
import Subscript from "@tiptap/extension-subscript";
import TextAlign from "@tiptap/extension-text-align";
import Link from "@tiptap/extension-link";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import "@/i18n";
import { BubbleToolbar, clearInlineFormatting } from "./BubbleToolbar";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("BubbleToolbar", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;
  let editor: Editor | null = null;

  beforeAll(() => {
    globalThis.ResizeObserver ??= class {
      callback: ResizeObserverCallback;
      constructor(cb: ResizeObserverCallback) {
        this.callback = cb;
      }
      observe(target: Element) {
        this.callback(
          [{ target, contentRect: {} as DOMRectReadOnly } as ResizeObserverEntry],
          this as unknown as ResizeObserver,
        );
      }
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root?.unmount();
      });
    }
    container?.remove();
    editor?.destroy();
    root = null;
    container = null;
    editor = null;
  });

  function createTestEditor(content: string = "<p>Hello world</p>") {
    return new Editor({
      extensions: [
        StarterKit,
        Underline,
        Highlight,
        Superscript,
        Subscript,
        TextAlign.configure({ types: ["heading", "paragraph"] }),
        Link.configure({ openOnClick: false }),
      ],
      content,
    });
  }

  function mountToolbar(ed: Editor) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root?.render(<BubbleToolbar editor={ed} />);
    });
  }

  function getButton(ariaLabel: string) {
    return document.querySelector<HTMLButtonElement>(
      `button[aria-label="${ariaLabel}"], button[title="${ariaLabel}"]`,
    );
  }

  it("does not read editor.view.dom while the editor view is unavailable", () => {
    const unmountedEditor = new Editor({
      extensions: [StarterKit],
      content: "<p>Hello</p>",
    });
    unmountedEditor.unmount();

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    expect(() => {
      act(() => {
        root?.render(<BubbleToolbar editor={unmountedEditor} />);
      });
    }).not.toThrow();

    unmountedEditor.destroy();
  });

  it("(a) updates bold button aria-pressed to true reactively on editor.commands.toggleBold() without other events", () => {
    editor = createTestEditor("<p>Hello world</p>");
    mountToolbar(editor);

    // Make toolbar visible by selecting "Hello"
    act(() => {
      editor?.commands.setTextSelection({ from: 1, to: 6 });
    });

    const boldBtn = getButton("Grassetto") ?? getButton("Bold") ?? getButton("toolbar.bold");
    expect(boldBtn).toBeTruthy();
    expect(boldBtn?.getAttribute("aria-pressed")).toBe("false");

    // Toggle bold directly through editor command — no mouse/keyboard events fired on toolbar
    act(() => {
      editor?.commands.toggleBold();
    });

    expect(boldBtn?.getAttribute("aria-pressed")).toBe("true");
  });

  it("(b) reflects active state when selecting already bold text", () => {
    editor = createTestEditor("<p>Plain <strong>bold text</strong> more plain</p>");
    mountToolbar(editor);

    // Select bold text range ("bold text", positions 7 to 16)
    act(() => {
      editor?.commands.setTextSelection({ from: 7, to: 16 });
    });

    const boldBtn = getButton("Grassetto") ?? getButton("Bold") ?? getButton("toolbar.bold");
    expect(boldBtn).toBeTruthy();
    expect(boldBtn?.getAttribute("aria-pressed")).toBe("true");

    // Move selection to plain text range ("Plain", positions 1 to 6)
    act(() => {
      editor?.commands.setTextSelection({ from: 1, to: 6 });
    });

    expect(boldBtn?.getAttribute("aria-pressed")).toBe("false");
  });

  it("(c) clearFormatting button removes bold, italic, underline, highlight while preserving link", () => {
    editor = createTestEditor(
      '<p><a href="https://example.com"><strong><em><s><u><mark>styled link</mark></u></s></em></strong></a></p>',
    );
    mountToolbar(editor);

    // Select the styled link text
    act(() => {
      editor?.commands.selectAll();
    });

    expect(editor.isActive("bold")).toBe(true);
    expect(editor.isActive("italic")).toBe(true);
    expect(editor.isActive("underline")).toBe(true);
    expect(editor.isActive("highlight")).toBe(true);
    expect(editor.isActive("strike")).toBe(true);
    expect(editor.isActive("link")).toBe(true);

    const clearBtn =
      getButton("Rimuovi formattazione") ??
      getButton("Clear formatting") ??
      getButton("toolbar.clearFormatting");
    expect(clearBtn).toBeTruthy();
    // Simple action button has no aria-pressed
    expect(clearBtn?.hasAttribute("aria-pressed")).toBe(false);

    // Click the clear formatting button
    act(() => {
      clearBtn?.click();
    });

    expect(editor.isActive("bold")).toBe(false);
    expect(editor.isActive("italic")).toBe(false);
    expect(editor.isActive("underline")).toBe(false);
    expect(editor.isActive("highlight")).toBe(false);
    expect(editor.isActive("strike")).toBe(false);
    // Link must be preserved
    expect(editor.isActive("link")).toBe(true);
    expect(editor.getAttributes("link").href).toBe("https://example.com");
  });

  it("clearInlineFormatting clears storedMarks when selection is empty", () => {
    editor = createTestEditor("<p>Test</p>");
    editor.commands.setTextSelection(1);
    editor.commands.setMark("bold");
    editor.commands.setMark("italic");

    expect(editor.state.storedMarks?.length).toBeGreaterThan(0);

    act(() => {
      clearInlineFormatting(editor!);
    });

    expect(editor.state.storedMarks).toEqual([]);
  });
});
