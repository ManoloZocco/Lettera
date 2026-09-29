// src/lib/export-webview.test.ts
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DocNode } from "./export-document";

/**
 * The Tauri webview has no Node `Buffer`. Vitest does, so an exporter that asks
 * JSZip for a "nodebuffer" passes here and throws "nodebuffer is not supported
 * by this platform" in the app. These tests load the writers with `Buffer`
 * removed, the way the webview sees them.
 */
const SAMPLE: DocNode = {
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: "Ciao" }] }],
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

async function withoutBuffer<T>(load: () => Promise<T>): Promise<T> {
  vi.resetModules();
  vi.stubGlobal("Buffer", undefined);
  return load();
}

describe("office export without Node Buffer", () => {
  it("builds a DOCX", async () => {
    const { buildDocx } = await withoutBuffer(() => import("./export-docx"));
    const bytes = await buildDocx(SAMPLE, { title: "Prova", language: "it", images: new Map() });
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(0);
  });

  it("builds an ODT", async () => {
    const { buildOdt } = await withoutBuffer(() => import("./export-odt"));
    const bytes = await buildOdt(SAMPLE, { title: "Prova", language: "it", images: new Map() });
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(0);
  });
});
