import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAppStore } from "@/stores/app-store";
import { TipTapEditor } from "./TipTapEditor";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(async () => null), convertFileSrc: (p: string) => p }));
vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));
// In development the editor loads the debug bridge once it is ready; this test
// ends before that import would, so the bridge is stubbed.
vi.mock("@/lib/debug/debug-bridge", () => ({ initDebugBridge: vi.fn(), sendPerformanceReport: vi.fn() }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("TipTapEditor font", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
    useAppStore.getState().setFontFamily("Literata");
  });

  it("l'elemento dell'editor porta il carattere scelto", async () => {
    useAppStore.getState().setFontFamily("JetBrains Mono");
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root!.render(<TipTapEditor content="<p>testo</p>" paneIndex={0} />);
    });
    const editor = useAppStore.getState().editor!;
    // The stylesheet gives `.tiptap` and `.prose` a font of their own, which
    // beats anything inherited from the container: the choice has to sit on
    // the editor element itself.
    expect(editor.view.dom.style.fontFamily).toContain("JetBrains Mono");

    await act(async () => {
      useAppStore.getState().setFontFamily("Inter");
    });
    expect(editor.view.dom.style.fontFamily).toContain("Inter");
    expect(editor.view.dom.style.fontFamily).not.toContain("JetBrains Mono");
  });
});
