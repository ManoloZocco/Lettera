import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Button } from "./Button";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("Button", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
  });

  function render(node: React.ReactNode) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root?.render(node));
    return container.querySelector("button")!;
  }

  it("is a plain button by default, so it never submits a form by accident", () => {
    expect(render(<Button>Salva</Button>).type).toBe("button");
  });

  it("takes its colours from the variant and its size from the size", () => {
    const b = render(<Button variant="primary" size="lg">Salva</Button>);
    expect(b.className).toContain("bg-primary");
    expect(b.className).toContain("text-primary-foreground");
    expect(b.className).toContain("h-8");
  });

  it("lets a class passed in win over the size, and keeps the text colour next to the caption size", () => {
    const b = render(<Button variant="ghost" size="sm" className="px-4">Ok</Button>);
    expect(b.className).toContain("px-4");
    expect(b.className).not.toContain("px-2");
    expect(b.className).toContain("text-caption");
    expect(b.className).toContain("text-muted-foreground");
  });

  it("every size is at least 24px tall (WCAG 2.5.8)", () => {
    for (const size of ["sm", "md", "lg", "icon", "icon-lg"] as const) {
      const b = render(<Button size={size} aria-label="x" />);
      expect(b.className).toMatch(/\bh-(6|7|8)\b/);
      act(() => root?.unmount());
      container?.remove();
    }
  });

  it("forwards the click and the disabled state", () => {
    const onClick = vi.fn();
    const b = render(<Button onClick={onClick} disabled>Salva</Button>);
    act(() => b.click());
    expect(onClick).not.toHaveBeenCalled();
    expect(b.disabled).toBe(true);
  });
});
