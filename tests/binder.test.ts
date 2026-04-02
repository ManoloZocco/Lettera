import { describe, it, expect } from "vitest";
import { parseManifest, serializeManifest } from "../src/lib/binder";

describe("Binder Utils", () => {
  it("should parse and serialize a valid project manifest", () => {
    const raw = JSON.stringify({
      binderVersion: "1.0",
      title: "My Book",
      tree: [{ id: "1", type: "file", path: "intro.md", title: "Intro" }]
    });
    
    const parsed = parseManifest(raw);
    expect(parsed.title).toBe("My Book");
    expect(parsed.tree[0].id).toBe("1");
    
    const serialized = serializeManifest(parsed);
    expect(JSON.parse(serialized).title).toBe("My Book");
  });
});
