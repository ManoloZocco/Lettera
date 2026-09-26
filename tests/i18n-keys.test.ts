import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import it_ from "../src/locales/it.json";
import en from "../src/locales/en.json";

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

/**
 * Keys referenced with a literal string: t("a.b"), i18n.t("a.b"), and the
 * labelKey/groupKey/categoryKey fields that tables of actions hand to t().
 * A missing key renders its English fallback, or the raw key when there is
 * none, so every one of them must exist in both bundles.
 */
function referencedKeys(): Map<string, string> {
  const keys = new Map<string, string>();
  const patterns = [
    /\bt\(\s*["']([A-Za-z0-9_]+\.[A-Za-z0-9_.\-]+)["']/g,
    /\b(?:labelKey|groupKey|categoryKey)\s*:\s*"([A-Za-z0-9_]+\.[A-Za-z0-9_.\-]+)"/g,
  ];
  for (const file of sources("src")) {
    const text = readFileSync(file, "utf8");
    for (const re of patterns) {
      for (const m of text.matchAll(re)) keys.set(m[1]!, file);
    }
  }
  return keys;
}

describe("i18n bundles", () => {
  const keys = referencedKeys();

  it("have every key the code references", () => {
    const missing = [...keys].filter(([k]) => !(k in it_) || !(k in en)).map(([k, f]) => `${k} (${f})`);
    expect(missing).toEqual([]);
  });

  it("have the same keys in Italian and English", () => {
    const itKeys = Object.keys(it_);
    const enKeys = new Set(Object.keys(en));
    expect(itKeys.filter((k) => !enKeys.has(k))).toEqual([]);
    expect([...enKeys].filter((k) => !(k in it_))).toEqual([]);
  });
});
