import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { useAppStore } from "@/stores/app-store";
import { StartScreen } from "./StartScreen";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, opts?: unknown) =>
      opts && typeof opts === "object" && "count" in opts ? `${key}:${(opts as { count: number }).count}` : key,
  }),
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

vi.mock("@/components/editor/TemplateSelector", () => ({ TemplateSelector: () => null }));

beforeAll(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

describe("StartScreen", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  beforeEach(() => {
    vi.useFakeTimers();
    useAppStore.setState(useAppStore.getInitialState());
    useAppStore.setState({
      settings: {
        ...useAppStore.getState().settings,
        recentFiles: [
          { name: "Uno.md", path: "/ws/Uno.md", folderPath: "/ws", lastOpened: new Date().toISOString() },
          { name: "Due.md", path: "/ws/Due.md", folderPath: "/ws", lastOpened: new Date().toISOString() },
        ],
        pinnedFiles: [],
      },
    });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root?.render(<StartScreen />);
    });
  });

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
    vi.useRealTimers();
  });

  it("names the animated title as one word and hides the single letters", () => {
    const h1 = container!.querySelector("h1")!;
    expect(h1.getAttribute("aria-label")).toBe("Lettera");
    expect(Array.from(h1.querySelectorAll("span")).every((s) => s.getAttribute("aria-hidden") === "true")).toBe(true);
  });

  it("stops morphing the title after five seconds", () => {
    const letters = () => Array.from(container!.querySelectorAll("h1 span")).map((s) => s.getAttribute("style"));
    act(() => {
      vi.advanceTimersByTime(5100);
    });
    const settled = letters();
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(letters()).toEqual(settled);
  });

  it("labels the search field and announces the number of results", () => {
    const input = container!.querySelector<HTMLInputElement>('[role="search"] input')!;
    expect(input.getAttribute("aria-label")).toBe("start.searchLabel");
    const status = container!.querySelector('[role="status"]')!;
    expect(status.textContent).toBe("");

    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(input, "uno");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(container!.querySelector('[role="status"]')!.textContent).toBe("start.resultsCount:1");
  });

  it("lists recent files as a list under a heading", () => {
    expect(container!.querySelector("h2")?.textContent).toContain("start.recent");
    expect(container!.querySelectorAll("ul > li").length).toBe(2);
  });
});
