import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Select } from "./Select";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Radix menus measure and observe their trigger.
class RO {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= RO as unknown as typeof ResizeObserver;
Element.prototype.scrollIntoView ??= () => {};
Element.prototype.hasPointerCapture ??= () => false;

describe("Select", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    document.body.innerHTML = "";
  });

  function render(onChange = vi.fn()) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() =>
      root?.render(
        <Select
          label="Salvataggio automatico"
          value={1000}
          onChange={onChange}
          options={[
            { value: 0, label: "Disattivato" },
            { value: 1000, label: "1 secondo" },
            { value: 5000, label: "5 secondi" },
          ]}
        />,
      ),
    );
    return onChange;
  }

  it("is a named button showing the current choice", () => {
    render();
    const trigger = container!.querySelector("button")!;
    expect(trigger.getAttribute("aria-label")).toBe("Salvataggio automatico");
    expect(trigger.textContent).toBe("1 secondo");
  });

  it("opens from the keyboard and offers the options as radio items", () => {
    const onChange = render();
    const trigger = container!.querySelector<HTMLElement>("button")!;
    trigger.focus();
    act(() => {
      trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
    const items = Array.from(document.querySelectorAll<HTMLElement>('[role="menuitemradio"]'));
    expect(items.map((i) => [i.textContent, i.getAttribute("aria-checked")])).toEqual([
      ["Disattivato", "false"],
      ["1 secondo", "true"],
      ["5 secondi", "false"],
    ]);
    act(() => {
      items[2]!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
    expect(onChange).toHaveBeenCalledWith(5000);
  });
});
