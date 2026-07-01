// src/components/sidebar/TableSettingsPanel.test.tsx
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { TableRow } from "@tiptap/extension-table-row";
import { describe, expect, it, afterEach, vi } from "vitest";
import { useAppStore } from "@/stores/app-store";
import { Table } from "@/components/editor/extensions/Table";
import { TableCell } from "@/components/editor/extensions/TableCell";
import { TableHeader } from "@/components/editor/extensions/TableHeader";
import { TableSettingsPanel } from "./TableSettingsPanel";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (_key: string, fallback?: string) => fallback ?? _key }),
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

describe("TableSettingsPanel", () => {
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
    editor?.destroy();
    root = null;
    container = null;
    editor = null;
    useAppStore.setState({ editor: null });
  });

  function setup() {
    editor = new Editor({
      element: document.createElement("div"),
      extensions: [StarterKit, Table, TableRow, TableCell, TableHeader],
    });
    editor.commands.insertTable({ rows: 1, cols: 1 });
    useAppStore.setState({ editor });

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root?.render(<TableSettingsPanel />);
    });
  }

  it("shows the table's current padding value", () => {
    setup();
    const input = container?.querySelector('input[type="number"]') as HTMLInputElement;
    expect(input.value).toBe("8");
  });

  it("updates the table's padding attr when the input changes", () => {
    setup();
    const input = container?.querySelector('input[type="number"]') as HTMLInputElement;
    act(() => {
      input.focus();
      Object.defineProperty(input, "value", { value: "16", configurable: true });
      input.dispatchEvent(new InputEvent("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(editor?.getAttributes("table").padding).toBe(16);
  });

  it("disables border color/width controls when borderStyle is none", () => {
    setup();
    act(() => {
      editor?.chain().updateAttributes("table", { borderStyle: "none" }).run();
    });
    const colorInput = container?.querySelector('input[type="color"]') as HTMLInputElement;
    expect(colorInput.disabled).toBe(true);
  });

  it("does not steal DOM focus from the input when a value changes", () => {
    setup();
    const input = container?.querySelector('input[type="number"]') as HTMLInputElement;
    act(() => {
      input.focus();
    });
    expect(document.activeElement).toBe(input);
    act(() => {
      Object.defineProperty(input, "value", { value: "20", configurable: true });
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(document.activeElement).toBe(input);
    expect(editor?.view.dom.contains(document.activeElement)).toBe(false);
  });
});
