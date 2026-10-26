import { describe, expect, it } from "vitest";
import { createVisitorGate } from "./visitor";

const key = (k: string, mods: Partial<KeyboardEvent> = {}) => ({ key: k, shiftKey: false, metaKey: false, ctrlKey: false, altKey: false, ...mods });

describe("la finestra e la tastiera del visitatore", () => {
  it("finché il visitatore non entra, i tasti di scorrimento scorrono la pagina", () => {
    const gate = createVisitorGate();
    expect(gate.key(key(" "), 800)).toEqual({ by: 680 });
    expect(gate.key(key(" ", { shiftKey: true }), 800)).toEqual({ by: -680 });
    expect(gate.key(key("PageDown"), 800)).toEqual({ by: 680 });
    expect(gate.key(key("ArrowUp"), 800)).toEqual({ by: -40 });
    expect(gate.key(key("End"), 800)).toEqual({ to: "end" });
    // Scrolling the page does not hand the window to the visitor.
    expect(gate.key(key("ArrowDown"), 800)).toEqual({ by: 40 });
  });

  it("un altro tasto vuol dire che il visitatore scrive nella finestra", () => {
    const gate = createVisitorGate();
    expect(gate.key(key("a"), 800)).toBeNull();
    expect(gate.key(key(" "), 800)).toBeNull();
  });

  it("dopo un clic nella finestra, o arrivandoci con Tab, i tasti sono del visitatore", () => {
    const gate = createVisitorGate();
    gate.arrive();
    expect(gate.key(key("ArrowDown"), 800)).toBeNull();
  });

  it("le combinazioni con ⌘, Ctrl o Alt restano alla finestra", () => {
    const gate = createVisitorGate();
    expect(gate.key(key("ArrowDown", { metaKey: true }), 800)).toBeNull();
  });

  it("una scena nuova rimette la pagina al comando", () => {
    const gate = createVisitorGate();
    gate.arrive();
    gate.leave();
    expect(gate.key(key("ArrowDown"), 800)).toEqual({ by: 40 });
  });
});
