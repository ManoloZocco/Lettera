import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/tauri", () => ({
  readDirectory: vi.fn(async () => [
    { name: "a.md", path: "/v/a.md", isDirectory: false },
    { name: "b.mdown", path: "/v/b.mdown", isDirectory: false },
    { name: "c.MKD", path: "/v/c.MKD", isDirectory: false },
    { name: "d.text", path: "/v/d.text", isDirectory: false },
    { name: "e.py", path: "/v/e.py", isDirectory: false },
  ]),
  readFile: vi.fn(),
}));

import { listMarkdownFiles } from "./workspace-search";

describe("listMarkdownFiles", () => {
  it("lists every Markdown spelling and plain-text prose, not code", async () => {
    await expect(listMarkdownFiles("/v")).resolves.toEqual(["/v/a.md", "/v/b.mdown", "/v/c.MKD", "/v/d.text"]);
  });
});
