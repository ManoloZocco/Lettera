import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dialog, DialogTitle } from "./Dialog";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("Dialog", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    document.body.innerHTML = "";
  });

  function render(props: Partial<React.ComponentProps<typeof Dialog>> = {}) {
    const onOpenChange = vi.fn();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() =>
      root?.render(
        <Dialog open onOpenChange={onOpenChange} {...props}>
          <DialogTitle>Modelli</DialogTitle>
          <button type="button">Primo</button>
        </Dialog>,
      ),
    );
    return onOpenChange;
  }

  const escape = () =>
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });

  it("is a dialog named by its title", () => {
    render();
    const dialog = document.querySelector('[role="dialog"]')!;
    expect(document.getElementById(dialog.getAttribute("aria-labelledby")!)?.textContent).toBe("Modelli");
  });

  it("asks to close on Escape", () => {
    const onOpenChange = render();
    escape();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("stays open when Escape belongs to something inside", () => {
    const onOpenChange = render({ onEscapeKeyDown: (e) => e.preventDefault() });
    escape();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("sits on the layer it was given", () => {
    render({ layer: "top" });
    expect(document.querySelector('[role="dialog"]')!.className).toContain("z-(--z-dialog-top)");
  });
});
