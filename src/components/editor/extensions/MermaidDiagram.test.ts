import { afterEach, describe, expect, it, vi } from "vitest";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { MermaidDiagram } from "./MermaidDiagram";

// Rendering the SVG is mermaid's job, and loading it in jsdom is slow: the
// node view only needs a renderer that answers.
vi.mock("mermaid", () => ({
  default: { initialize: vi.fn(), render: vi.fn(async () => ({ svg: "<svg></svg>" })) },
}));

const DIAGRAM = '<div data-type="mermaid-diagram"><pre><code>graph TD; A--&gt;B</code></pre></div>';

let editor: Editor | null = null;

afterEach(() => {
  editor?.destroy();
  editor = null;
});

function mount(isSplitView: () => boolean): HTMLElement {
  editor = new Editor({
    element: document.createElement("div"),
    extensions: [StarterKit, MermaidDiagram.configure({ isSplitView })],
    content: DIAGRAM,
  });
  const container = editor.view.dom.querySelector<HTMLElement>(".lettera-mermaid-diagram");
  if (!container) throw new Error("diagram not rendered");
  return container;
}

describe("MermaidDiagram split view", () => {
  it("con la vista divisa attiva il diagramma mostra codice e anteprima", () => {
    expect(mount(() => true).classList.contains("is-split")).toBe(true);
  });

  it("con la vista divisa spenta mostra solo l'anteprima", () => {
    expect(mount(() => false).classList.contains("is-split")).toBe(false);
  });
});
