import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/tauri", () => ({ readDirectory: vi.fn(), readFile: vi.fn() }));

import { readDirectory } from "@/lib/tauri";
import { MARKDOWN_EXTENSIONS, PROSE_TEXT_EXTENSIONS } from "./document-formats";
import { listMarkdownFiles } from "./workspace-search";

function folderWith(names: string[]) {
  vi.mocked(readDirectory).mockResolvedValue(
    names.map((name) => ({ name, path: `/v/${name}`, isDirectory: false })) as never,
  );
}

describe("listMarkdownFiles", () => {
  it("lists every Markdown spelling and plain-text prose, not code", async () => {
    folderWith(["a.md", "b.mdown", "c.MKD", "d.text", "e.py"]);
    await expect(listMarkdownFiles("/v")).resolves.toEqual(["/v/a.md", "/v/b.mdown", "/v/c.MKD", "/v/d.text"]);
  });

  it("reads the same extensions as the rest of Lettera", async () => {
    const names = [...MARKDOWN_EXTENSIONS, ...PROSE_TEXT_EXTENSIONS].map((ext) => `doc.${ext}`);
    folderWith([...names, "script.py", "note.org"]);
    await expect(listMarkdownFiles("/v")).resolves.toEqual(names.map((name) => `/v/${name}`));
  });
});
