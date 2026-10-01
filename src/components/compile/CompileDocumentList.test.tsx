import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CompileDocumentList } from "./CompileDocumentList";
import type { CompileDocument } from "@/lib/compile";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown, opts?: Record<string, unknown>) =>
      typeof fallback === "string"
        ? fallback.replace(/\{\{(\w+)\}\}/g, (_m, k) => String((opts as Record<string, unknown> | undefined)?.[k] ?? ""))
        : key,
  }),
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

const doc = (id: string, title: string, missing = false): CompileDocument =>
  ({ id, title, html: "", markdown: "", wordCount: 10, path: `/ws/${title}.md`, missing }) as CompileDocument;

describe("CompileDocumentList", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
  });

  function render(onReorder = vi.fn(), docs = [doc("a", "Uno"), doc("b", "Due"), doc("c", "Tre", true)]) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() =>
      root?.render(
        <CompileDocumentList
          documents={docs}
          selectedIds={new Set(["a", "b"])}
          onToggle={() => {}}
          onToggleAll={() => {}}
          onReorder={onReorder}
        />,
      ),
    );
    return onReorder;
  }

  it("is a list whose checkboxes are named after the documents", () => {
    render();
    expect(container!.querySelectorAll('[role="listitem"]')).toHaveLength(3);
    expect(Array.from(container!.querySelectorAll("input")).map((i) => i.getAttribute("aria-label"))).toEqual([
      "Uno",
      "Due",
      "Tre",
    ]);
  });

  it("reorders with plain buttons, and says where the document went", () => {
    const onReorder = render();
    const down = container!.querySelector<HTMLButtonElement>('[aria-label="Sposta giù: Uno"]')!;
    act(() => down.click());
    expect(onReorder).toHaveBeenCalledWith(0, 1);
    expect(container!.querySelector('[role="status"]')?.textContent).toBe("Uno: posizione 2 di 3");
  });

  it("disables the moves that would leave the list", () => {
    render();
    expect(container!.querySelector<HTMLButtonElement>('[aria-label="Sposta su: Uno"]')!.disabled).toBe(true);
    expect(container!.querySelector<HTMLButtonElement>('[aria-label="Sposta giù: Tre"]')!.disabled).toBe(true);
  });

  it("flags a missing file in text, not only by colour", () => {
    render();
    expect(container!.textContent).toContain("file mancante");
  });
});
