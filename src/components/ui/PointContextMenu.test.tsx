import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PointContextMenu } from "./PointContextMenu";

// Radix positions the menu with floating-ui, which wants a ResizeObserver.
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

describe("PointContextMenu", () => {
  let root: Root | null = null;
  let host: HTMLDivElement | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    host?.remove();
    root = null;
    host = null;
  });

  function render(onClose: () => void, onSelect: () => void) {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => {
      root?.render(
        <PointContextMenu
          x={10}
          y={20}
          label="File actions"
          onClose={onClose}
          items={[
            { key: "a", label: "First", onSelect },
            { key: "b", label: "Second", onSelect: () => {}, danger: true, separatorBefore: true },
          ]}
        />,
      );
    });
  }

  it("is a labelled menu whose items are menuitems, with focus inside it", () => {
    render(vi.fn(), vi.fn());
    const menu = document.querySelector('[role="menu"]');
    expect(menu?.getAttribute("aria-label")).toBe("File actions");
    const items = Array.from(document.querySelectorAll('[role="menuitem"]')).map((e) => e.textContent);
    expect(items).toEqual(["First", "Second"]);
    expect(menu?.contains(document.activeElement)).toBe(true);
  });

  it("closes on Escape", () => {
    const onClose = vi.fn();
    render(onClose, vi.fn());
    act(() => {
      document.activeElement?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("runs the chosen item without also reporting a plain close", () => {
    const onClose = vi.fn();
    const onSelect = vi.fn();
    render(onClose, onSelect);
    const first = document.querySelector<HTMLElement>('[role="menuitem"]')!;
    act(() => {
      first.focus();
      first.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });
});
