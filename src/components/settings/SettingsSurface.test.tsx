import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SettingsSurface } from "./SettingsSurface";
import { SettingRow } from "./shared";
import { Toggle } from "@/components/ui/Toggle";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { NumberStepper } from "@/components/ui/NumberStepper";

// React 19 only runs act() without warnings when told it is in a test.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addEventListener: () => {},
  removeEventListener: () => {},
  addListener: () => {},
  removeListener: () => {},
  dispatchEvent: () => false,
})) as unknown as typeof window.matchMedia;

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) => (typeof fallback === "string" ? fallback : key),
  }),
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

describe("settings window semantics", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
  });

  function render(node: React.ReactNode) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root?.render(node));
  }

  const tabs = () => Array.from(container!.querySelectorAll<HTMLElement>('[role="tab"]'));
  const key = (el: HTMLElement, k: string) =>
    act(() => {
      el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));
    });

  it("lists the sections as a vertical tab list wired to one panel", () => {
    render(<SettingsSurface initialTab="appearance" />);
    const list = container!.querySelector('[role="tablist"]');
    expect(list?.getAttribute("aria-orientation")).toBe("vertical");
    expect(tabs().map((t) => [t.getAttribute("aria-selected"), t.tabIndex]).filter(([s]) => s === "true")).toEqual([["true", 0]]);
    expect(tabs().filter((t) => t.tabIndex === 0)).toHaveLength(1);

    const panel = container!.querySelector('[role="tabpanel"]')!;
    const selected = tabs().find((t) => t.getAttribute("aria-selected") === "true")!;
    expect(selected.getAttribute("aria-controls")).toBe(panel.id);
    expect(panel.getAttribute("aria-labelledby")).toBe(selected.id);
  });

  it("moves between sections with the arrow keys, Home and End, showing each at once", () => {
    render(<SettingsSurface initialTab="general" />);
    const first = tabs()[0]!;
    first.focus();
    key(first, "ArrowDown");
    expect(tabs()[1]!.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(tabs()[1]);
    key(tabs()[1]!, "End");
    expect(tabs()[tabs().length - 1]!.getAttribute("aria-selected")).toBe("true");
    key(tabs()[tabs().length - 1]!, "ArrowDown");
    expect(tabs()[0]!.getAttribute("aria-selected")).toBe("true");
    key(tabs()[0]!, "ArrowUp");
    expect(tabs()[tabs().length - 1]!.getAttribute("aria-selected")).toBe("true");
  });

  it("names a switch after the row that holds it, and describes it", () => {
    render(
      <SettingRow label="Controllo ortografico" description="Sottolinea gli errori">
        <Toggle checked onChange={() => {}} />
      </SettingRow>,
    );
    const sw = container!.querySelector<HTMLElement>('[role="switch"]')!;
    expect(document.getElementById(sw.getAttribute("aria-labelledby")!)?.textContent).toBe("Controllo ortografico");
    expect(document.getElementById(sw.getAttribute("aria-describedby")!)?.textContent).toBe("Sottolinea gli errori");
    expect(sw.getAttribute("aria-checked")).toBe("true");
  });

  it("lets a switch outside a row carry its own name", () => {
    render(<Toggle label="Pianificazione" checked={false} onChange={() => {}} />);
    expect(container!.querySelector('[role="switch"]')?.getAttribute("aria-label")).toBe("Pianificazione");
  });

  it("exposes a segmented control as a named group of pressed buttons", () => {
    const onChange = vi.fn();
    render(
      <SettingRow label="Interlinea">
        <SegmentedControl
          options={[
            { value: "a", label: "Compatta" },
            { value: "b", label: "Normale" },
          ]}
          value="b"
          onChange={onChange}
        />
      </SettingRow>,
    );
    const group = container!.querySelector('[role="group"]')!;
    expect(document.getElementById(group.getAttribute("aria-labelledby")!)?.textContent).toBe("Interlinea");
    const buttons = Array.from(group.querySelectorAll("button"));
    expect(buttons.map((b) => b.getAttribute("aria-pressed"))).toEqual(["false", "true"]);
    act(() => buttons[0]!.click());
    expect(onChange).toHaveBeenCalledWith("a");
  });

  it("steps a number with 24px buttons that announce the new value", () => {
    const onChange = vi.fn();
    render(
      <NumberStepper value={5} onChange={onChange} min={1} max={10} decreaseLabel="Meno" increaseLabel="Più" />,
    );
    const [less, more] = Array.from(container!.querySelectorAll("button"));
    expect(less!.className).toContain("h-6");
    expect(more!.className).toContain("w-6");
    expect(container!.querySelector('[role="status"]')?.textContent).toBe("5");
    act(() => more!.click());
    expect(onChange).toHaveBeenCalledWith(6);
  });
});

describe("NumberField", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
  });

  async function setup(onCommit = vi.fn()) {
    const { NumberField } = await import("@/components/ui/NumberField");
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root?.render(<NumberField label="Durata" value={25} min={1} max={120} onCommit={onCommit} />));
    return { onCommit, input: container.querySelector("input")! };
  }

  const type = (input: HTMLInputElement, text: string) =>
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(input, text);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });

  it("can be emptied and retyped, committing only valid numbers", async () => {
    const { onCommit, input } = await setup();
    type(input, "");
    expect(input.value).toBe("");
    expect(onCommit).not.toHaveBeenCalled();
    type(input, "30");
    expect(onCommit).toHaveBeenLastCalledWith(30);
  });

  it("clamps what it commits and goes back to the stored value when left empty", async () => {
    const { onCommit, input } = await setup();
    type(input, "500");
    expect(onCommit).toHaveBeenLastCalledWith(120);
    type(input, "");
    act(() => {
      input.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });
    expect(input.value).toBe("25");
  });
});
