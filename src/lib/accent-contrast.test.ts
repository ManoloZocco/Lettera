import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { PRIMARY_COLORS, isDarkThemeId } from "@/lib/themes";
import { applyTheme, type ResolvedTheme } from "@/hooks/useTheme";

type Rgba = [number, number, number, number];

const css = readFileSync(resolve(process.cwd(), "src/styles/globals.css"), "utf8");

/** Collects every `--token: value;` declared in the `[data-theme="id"]` blocks of globals.css. */
function themeTokens(id: string): Record<string, string> {
  const tokens: Record<string, string> = {};
  const block = new RegExp(`(?:^|\\n)(?::root,\\n)?\\[data-theme="${id}"\\]\\s*\\{([^}]*)\\}`, "g");
  for (const match of css.matchAll(block)) {
    for (const line of match[1]!.split("\n")) {
      const decl = line.match(/^\s*--([a-z-]+):\s*([^;]+);/);
      if (decl) tokens[decl[1]!] = decl[2]!.trim();
    }
  }
  return tokens;
}

function parseColor(value: string): Rgba {
  const hex = value.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const h = hex[1]!;
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(1) as Rgba;
  }
  const fn = value.match(/^rgba?\(([^)]+)\)$/);
  if (fn) {
    const p = fn[1]!.split(",").map((x) => parseFloat(x));
    return [p[0]!, p[1]!, p[2]!, p[3] ?? 1];
  }
  throw new Error(`Unsupported color: ${value}`);
}

function over(fg: Rgba, bg: Rgba): Rgba {
  return [0, 1, 2].map((i) => fg[i]! * fg[3] + bg[i]! * (1 - fg[3])).concat(1) as Rgba;
}

function luminance([r, g, b]: Rgba): number {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const ALL_THEMES: ResolvedTheme[] = [
  "light",
  "dark",
  "sepia",
  "paper",
  "nord",
  "dracula",
  "solarized-dark",
  "high-contrast-light",
  "high-contrast-dark",
];
const FIXED_PALETTE: ResolvedTheme[] = ["high-contrast-light", "high-contrast-dark"];
const ACCENT_THEMES = ALL_THEMES.filter((t) => !FIXED_PALETTE.includes(t));

function surfaces(id: string): { page: Rgba; sidebar: Rgba } {
  const tokens = themeTokens(id);
  const page = parseColor(tokens.background!);
  return { page, sidebar: over(parseColor(tokens.sidebar!), page) };
}

describe("accent colors keep their contrast on every theme", () => {
  for (const themeId of ACCENT_THEMES) {
    for (const accent of PRIMARY_COLORS) {
      it(`${accent.id} on ${themeId}`, () => {
        const dark = isDarkThemeId(themeId);
        const primary = parseColor(dark ? accent.darkValue : accent.value);
        const foreground = parseColor(dark ? accent.darkForeground : accent.foreground);
        const { page, sidebar } = surfaces(themeId);

        for (const [name, surface] of [["page", page], ["sidebar", sidebar]] as const) {
          // Accent as text, plain and over its own 10% tint (the active row).
          expect(contrast(primary, surface), `text on ${name}`).toBeGreaterThanOrEqual(4.5);
          const tint = over([primary[0], primary[1], primary[2], 0.1], surface);
          expect(contrast(primary, tint), `text on ${name} tint`).toBeGreaterThanOrEqual(4.5);
        }
        // Label on a solid accent button.
        expect(contrast(foreground, primary), "foreground on accent").toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});

describe("the focus ring keeps 3:1 against the surfaces", () => {
  const ringOf = (themeId: string, accentId: string): Rgba => {
    if (FIXED_PALETTE.includes(themeId as ResolvedTheme)) {
      return parseColor(themeTokens(themeId).ring!);
    }
    // The themes define --ring as var(--primary), and the accent is --primary.
    expect(themeTokens(themeId).ring).toBe("var(--primary)");
    const accent = PRIMARY_COLORS.find((a) => a.id === accentId)!;
    return parseColor(isDarkThemeId(themeId) ? accent.darkValue : accent.value);
  };

  for (const themeId of ALL_THEMES) {
    for (const accent of PRIMARY_COLORS) {
      it(`${accent.id} on ${themeId}`, () => {
        const ring = ringOf(themeId, accent.id);
        const { page, sidebar } = surfaces(themeId);
        expect(contrast(ring, page), "ring on page").toBeGreaterThanOrEqual(3);
        expect(contrast(ring, sidebar), "ring on sidebar").toBeGreaterThanOrEqual(3);
      });
    }
  }
});

describe("secondary text keeps 4.5:1 on the page and the sidebar", () => {
  for (const themeId of ALL_THEMES) {
    it(themeId, () => {
      const muted = parseColor(themeTokens(themeId)["muted-foreground"]!);
      const { page, sidebar } = surfaces(themeId);
      expect(contrast(muted, page), "on page").toBeGreaterThanOrEqual(4.5);
      expect(contrast(muted, sidebar), "on sidebar").toBeGreaterThanOrEqual(4.5);
    });
  }
});

/** Every fill a piece of text can sit on: page, sidebar, and the neutral panels. */
function allSurfaces(id: string): Array<[string, Rgba]> {
  const tokens = themeTokens(id);
  const page = parseColor(tokens.background!);
  return ["background", "secondary", "muted", "card", "popover", "sidebar"]
    .filter((name) => tokens[name])
    .map((name) => [name, over(parseColor(tokens[name]!), page)] as [string, Rgba]);
}

describe("secondary text keeps 4.5:1 on every surface", () => {
  for (const themeId of ALL_THEMES) {
    it(themeId, () => {
      const muted = parseColor(themeTokens(themeId)["muted-foreground"]!);
      const foreground = parseColor(themeTokens(themeId).foreground!);
      for (const [name, surface] of allSurfaces(themeId)) {
        expect(contrast(muted, surface), `on ${name}`).toBeGreaterThanOrEqual(4.5);
        // A hovered row (the usual `hover:bg-foreground/5`) tints the surface with the text colour.
        const hovered = over([foreground[0], foreground[1], foreground[2], 0.05 * foreground[3]], surface);
        expect(contrast(muted, hovered), `on ${name}, hovered`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});

describe("the error red is readable as text and carries its label as a button", () => {
  for (const themeId of ALL_THEMES) {
    it(themeId, () => {
      const tokens = themeTokens(themeId);
      const destructive = parseColor(tokens.destructive!);
      for (const [name, surface] of allSurfaces(themeId)) {
        expect(contrast(destructive, surface), `text on ${name}`).toBeGreaterThanOrEqual(4.5);
      }
      const label = parseColor(tokens["destructive-foreground"]!);
      expect(contrast(label, destructive), "label on the red button").toBeGreaterThanOrEqual(4.5);
    });
  }
});

describe("the status colours read as text, as a tinted chip and as a button", () => {
  for (const themeId of ALL_THEMES) {
    for (const status of ["success", "warning"] as const) {
      it(`${status} on ${themeId}`, () => {
        const tokens = themeTokens(themeId);
        const colour = parseColor(tokens[status]!);
        for (const [name, surface] of allSurfaces(themeId)) {
          expect(contrast(colour, surface), `text on ${name}`).toBeGreaterThanOrEqual(4.5);
          const chip = over([colour[0], colour[1], colour[2], 0.12], surface);
          expect(contrast(colour, chip), `text on a tinted chip over ${name}`).toBeGreaterThanOrEqual(4.5);
        }
        const label = parseColor(tokens[`${status}-foreground`]!);
        expect(contrast(label, colour), "label on the solid button").toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});

describe("the edge of a text field keeps 3:1 against every surface", () => {
  for (const themeId of ALL_THEMES) {
    it(themeId, () => {
      const edge = parseColor(themeTokens(themeId)["control-border"]!);
      for (const [name, surface] of allSurfaces(themeId)) {
        expect(contrast(edge, surface), `on ${name}`).toBeGreaterThanOrEqual(3);
      }
    });
  }
});

describe("the editor content keeps its contrast", () => {
  const SYNTAX = ["keyword", "string", "number", "builtin", "function", "variable", "meta", "comment"];

  for (const themeId of ACCENT_THEMES) {
    it(`syntax colors on ${themeId}`, () => {
      const tokens = themeTokens(themeId);
      const page = parseColor(tokens.background!);
      const codeBackground = over(parseColor(tokens.secondary!), page);
      for (const name of SYNTAX) {
        const value = tokens[`syn-${name}`];
        expect(value, `--syn-${name} defined`).toBeDefined();
        const color = parseColor(value!);
        expect(contrast(color, codeBackground), `${name} on code block`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(color, page), `${name} on page`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  for (const themeId of ALL_THEMES) {
    it(`highlighted and found text on ${themeId}`, () => {
      const tokens = themeTokens(themeId);
      const page = parseColor(tokens.background!);
      for (const name of ["highlight-bg", "highlight-current-bg"]) {
        expect(tokens[name], `--${name} defined`).toBeDefined();
        const background = over(parseColor(tokens[name]!), page);
        const text = over(parseColor(tokens.foreground!), background);
        expect(contrast(text, background), name).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});

describe("applyTheme", () => {
  afterEach(() => {
    const root = document.documentElement;
    root.removeAttribute("style");
    root.removeAttribute("data-theme");
  });

  it("uses the light shade on light themes and the dark shade on dark ones", () => {
    const blue = PRIMARY_COLORS.find((a) => a.id === "blue")!;
    applyTheme("light", "blue");
    expect(document.documentElement.style.getPropertyValue("--primary")).toBe(blue.value);
    applyTheme("nord", "blue");
    expect(document.documentElement.style.getPropertyValue("--primary")).toBe(blue.darkValue);
    expect(document.documentElement.style.getPropertyValue("--primary-foreground")).toBe(
      blue.darkForeground,
    );
  });

  it("leaves the high-contrast themes with their own palette", () => {
    applyTheme("light", "rose");
    applyTheme("high-contrast-dark", "rose");
    const style = document.documentElement.style;
    expect(style.getPropertyValue("--primary")).toBe("");
    expect(style.getPropertyValue("--primary-foreground")).toBe("");
  });

  it("never sets --ring inline, and clears one left by an older version", () => {
    document.documentElement.style.setProperty("--ring", "red");
    applyTheme("dark", "green");
    expect(document.documentElement.style.getPropertyValue("--ring")).toBe("");
  });
});
