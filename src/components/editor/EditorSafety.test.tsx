import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BlockHandle } from "./BlockHandle";
import { TableHandles } from "./TableHandles";
import { FindReplace } from "./FindReplace";
import { BubbleToolbar } from "./BubbleToolbar";

// Mock Tauri APIs
vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
}));

describe("Editor Component Safety", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;
  let editor: Editor | null = null;

  afterEach(() => {
    if (root) {
      act(() => {
        root?.unmount();
      });
    }
    container?.remove();
    root = null;
    container = null;
    if (editor) {
      editor.destroy();
      editor = null;
    }
  });

  const setupUnmountedEditor = () => {
    editor = new Editor({
      extensions: [StarterKit],
      content: "<p>Hello</p>",
    });
    // Unmount ProseMirror view to simulate unmounted state
    editor.unmount();

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    return editor;
  };

  it("BlockHandle does not read editor.view.dom while the editor view is unavailable", () => {
    const unmountedEditor = setupUnmountedEditor();
    expect(() => {
      act(() => {
        root?.render(<BlockHandle editor={unmountedEditor} />);
      });
    }).not.toThrow();
  });

  it("TableHandles does not read editor.view.dom while the editor view is unavailable", () => {
    const unmountedEditor = setupUnmountedEditor();
    const mockTableController = {
      selectionRect: null,
      selection: null,
      refreshOverlayFromDom: vi.fn(),
      setRowSelection: vi.fn(),
      setColumnSelection: vi.fn(),
      clearCurrentArea: vi.fn(),
      pasteMatrixInCurrentArea: vi.fn(),
    };
    expect(() => {
      act(() => {
        root?.render(<TableHandles editor={unmountedEditor} tableController={mockTableController} />);
      });
    }).not.toThrow();
  });

  it("FindReplace does not read editor.view.dom while the editor view is unavailable", () => {
    const unmountedEditor = setupUnmountedEditor();
    expect(() => {
      act(() => {
        root?.render(
          <FindReplace
            editor={unmountedEditor}
            visible={true}
            onClose={() => {}}
          />
        );
      });
    }).not.toThrow();
  });

  it("BubbleToolbar does not read editor.view.dom while the editor view is unavailable", () => {
    const unmountedEditor = setupUnmountedEditor();
    expect(() => {
      act(() => {
        root?.render(<BubbleToolbar editor={unmountedEditor} />);
      });
    }).not.toThrow();
  });
});
