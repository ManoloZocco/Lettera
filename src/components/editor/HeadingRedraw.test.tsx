import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAppStore } from "@/stores/app-store";
import { TipTapEditor } from "./TipTapEditor";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(async () => null), convertFileSrc: (p: string) => p }));
vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));

describe("TipTapEditor headings", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
  });

  it("typing does not make ProseMirror redraw the headings", async () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root!.render(<TipTapEditor content="<h1>Uno</h1><p>testo</p><h2>Due</h2><p>altro</p>" paneIndex={0} />);
    });
    const editor = useAppStore.getState().editor!;
    expect(editor).toBeTruthy();
    const headingsBefore = Array.from(editor.view.dom.querySelectorAll("h1, h2"));
    for (const ch of "abc") {
      await act(async () => {
        editor.view.dispatch(editor.view.state.tr.insertText(ch, editor.state.doc.content.size - 1));
        await new Promise((r) => setTimeout(r, 0));
      });
    }
    const headingsAfter = Array.from(editor.view.dom.querySelectorAll("h1, h2"));
    expect(headingsAfter).toHaveLength(2);
    expect(headingsAfter[0]).toBe(headingsBefore[0]);
    expect(headingsAfter[1]).toBe(headingsBefore[1]);
  });
});
