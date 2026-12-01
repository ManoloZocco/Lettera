import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyTheme } from "@/hooks/useTheme";
import { BOOT_THEME_KEY } from "./theme-boot";

// public/boot.js runs in <head>, before the CSS and before any app code: it is
// what paints the first frame in the user's theme instead of the light default.
const bootScript = readFileSync(path.resolve(__dirname, "../../public/boot.js"), "utf8");

// The test environment has no localStorage: a plain in-memory one stands in.
function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, String(v)),
  };
}

beforeEach(() => vi.stubGlobal("localStorage", memoryStorage()));
afterEach(() => {
  window.__letteraTakeEarlyKeys?.();
  window.__letteraTakeEarlyKeys = undefined;
  vi.unstubAllGlobals();
});

function runBootScript() {
  new Function(bootScript)();
}

function systemPrefersDark(dark: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: dark && query.includes("dark"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

const root = document.documentElement;
const theme = () => root.getAttribute("data-theme");

describe("boot.js, the theme of the first frame", () => {
  beforeEach(() => {
    root.removeAttribute("data-theme");
    root.style.removeProperty("--primary");
    root.style.removeProperty("--primary-foreground");
  });

  it("paints the theme of the last session", () => {
    systemPrefersDark(true);
    localStorage.setItem(
      BOOT_THEME_KEY,
      JSON.stringify({ theme: "sepia", followsSystem: false, primary: "#123456", primaryForeground: "#ffffff" }),
    );
    runBootScript();
    expect(theme()).toBe("sepia");
    expect(root.style.getPropertyValue("--primary")).toBe("#123456");
    expect(root.style.getPropertyValue("--primary-foreground")).toBe("#ffffff");
  });

  it("follows the system when the theme is automatic, even if the system changed since", () => {
    systemPrefersDark(true);
    localStorage.setItem(BOOT_THEME_KEY, JSON.stringify({ theme: "light", followsSystem: true }));
    runBootScript();
    expect(theme()).toBe("dark");
  });

  it("uses the system theme on the very first launch", () => {
    systemPrefersDark(true);
    runBootScript();
    expect(theme()).toBe("dark");

    systemPrefersDark(false);
    runBootScript();
    expect(theme()).toBe("light");
  });

  it("does not stop the page when what it finds is not valid", () => {
    systemPrefersDark(true);
    localStorage.setItem(BOOT_THEME_KEY, "{not json");
    expect(runBootScript).not.toThrow();
    expect(theme()).toBe("dark");
  });
});

describe("applyTheme remembers the theme for the next launch", () => {
  it("saves the theme, whether it follows the system, and the accent's shade", () => {
    applyTheme("nord", "green", false);
    const saved = JSON.parse(localStorage.getItem(BOOT_THEME_KEY) ?? "null");
    expect(saved).toMatchObject({ theme: "nord", followsSystem: false });
    expect(saved.primary).toBe(root.style.getPropertyValue("--primary"));
    expect(saved.primary).not.toBe("");
  });

  it("saves no accent for the high-contrast themes, which keep their own", () => {
    applyTheme("high-contrast-dark", "green", true);
    const saved = JSON.parse(localStorage.getItem(BOOT_THEME_KEY) ?? "null");
    expect(saved).toMatchObject({ theme: "high-contrast-dark", followsSystem: true });
    expect(saved.primary).toBeUndefined();
  });
});
