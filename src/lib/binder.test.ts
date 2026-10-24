import { describe, it, expect } from "vitest";
import { buildBinderTree } from "./binder";
import { MARKDOWN_EXTENSIONS, PROSE_TEXT_EXTENSIONS } from "./document-formats";

describe("buildBinderTree", () => {
  it("keeps text documents and drops other files", () => {
    const tree = buildBinderTree([
      { name: "capitolo-1.md", isDirectory: false },
      { name: "cover.png", isDirectory: false },
      { name: "note.txt", isDirectory: false },
      { name: "lettera.json", isDirectory: false },
    ]);
    expect(tree.map((i) => i.title)).toEqual(["capitolo-1", "note"]);
    expect(tree.every((i) => i.type === "file")).toBe(true);
    expect(tree[0]?.path).toBe("capitolo-1.md");
  });

  it("keeps the same extensions as the rest of Lettera", () => {
    const names = [...MARKDOWN_EXTENSIONS, ...PROSE_TEXT_EXTENSIONS].map((ext) => `doc.${ext}`);
    const tree = buildBinderTree([...names, "script.py", "note.org"].map((name) => ({ name, isDirectory: false })));
    expect(tree.map((i) => i.path)).toEqual(names);
  });

  it("keeps every Markdown spelling and .text files", () => {
    const tree = buildBinderTree([
      { name: "a.mdown", isDirectory: false },
      { name: "b.mkd", isDirectory: false },
      { name: "c.text", isDirectory: false },
      { name: "d.py", isDirectory: false },
    ]);
    expect(tree.map((i) => i.path)).toEqual(["a.mdown", "b.mkd", "c.text"]);
  });

  it("keeps folders only when they contain text documents, with relative paths", () => {
    const tree = buildBinderTree([
      {
        name: "parte-1",
        isDirectory: true,
        children: [{ name: "cap-1.md", isDirectory: false }],
      },
      {
        name: "immagini",
        isDirectory: true,
        children: [{ name: "foto.jpg", isDirectory: false }],
      },
    ]);
    expect(tree).toHaveLength(1);
    expect(tree[0]?.type).toBe("folder");
    expect(tree[0]?.children?.[0]?.path).toBe("parte-1/cap-1.md");
  });

  it("assigns unique ids to every item", () => {
    const tree = buildBinderTree([
      { name: "a.md", isDirectory: false },
      { name: "b.md", isDirectory: false },
    ]);
    expect(tree[0]?.id).toBeTruthy();
    expect(tree[0]?.id).not.toBe(tree[1]?.id);
  });
});
