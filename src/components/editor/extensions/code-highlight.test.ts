import { afterEach, describe, expect, it, vi } from "vitest";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { CodeBlockWithCopy } from "./CodeBlockWithCopy";

let editor: Editor | null = null;

function makeEditor(content: string): Editor {
  editor = new Editor({
    element: document.createElement("div"),
    extensions: [StarterKit.configure({ codeBlock: false }), CodeBlockWithCopy],
    content,
  });
  return editor;
}

/** The text of every highlighted span, with its classes. */
function spans(ed: Editor): Array<[string, string]> {
  return [...ed.view.dom.querySelectorAll("pre span[class]")].map((s) => [s.className, s.textContent ?? ""]);
}

afterEach(() => {
  editor?.destroy();
  editor = null;
});

describe("code highlighting", () => {
  it("highlights a code block once lowlight has loaded", async () => {
    const ed = makeEditor('<p>testo</p><pre><code class="language-javascript">const x = 1;</code></pre>');
    await vi.waitFor(() => expect(spans(ed)).toContainEqual(["hljs-keyword", "const"]));
  });

  it("re-highlights only the edited block, and keeps it right", async () => {
    const ed = makeEditor(
      '<pre><code class="language-javascript">const a = 1;</code></pre><p>testo</p><pre><code class="language-python">def f(): pass</code></pre>',
    );
    await vi.waitFor(() => expect(spans(ed)).toContainEqual(["hljs-keyword", "def"]));

    // Typing in the paragraph keeps the blocks around it highlighted.
    ed.commands.insertContentAt(ed.state.doc.child(0).nodeSize + 1, "altro ");
    expect(spans(ed)).toContainEqual(["hljs-keyword", "const"]);

    // Typing a keyword in the first block highlights it.
    ed.commands.insertContentAt(1, "return ");
    expect(ed.state.doc.child(0).textContent).toBe("return const a = 1;");
    expect(spans(ed).filter(([c]) => c === "hljs-keyword").map(([, t]) => t)).toEqual(["return", "const", "def", "pass"]);
  });

  it("follows a change of language", async () => {
    const ed = makeEditor('<pre><code class="language-python">def f(): pass</code></pre>');
    await vi.waitFor(() => expect(spans(ed)).toContainEqual(["hljs-keyword", "def"]));
    ed.commands.updateAttributes("codeBlock", { language: "plaintext" });
    expect(spans(ed)).toEqual([]);
  });

  it("highlights a block added after the start", async () => {
    const ed = makeEditor("<p>solo testo</p>");
    ed.commands.insertContentAt(ed.state.doc.content.size, '<pre><code class="language-javascript">let y = 2;</code></pre>');
    await vi.waitFor(() => expect(spans(ed)).toContainEqual(["hljs-keyword", "let"]));
  });
});
