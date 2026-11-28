import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(async () => null) }));
vi.mock("@tauri-apps/api/app", () => ({ getVersion: vi.fn(async () => "0.2.48") }));
vi.mock("@/lib/platform", () => ({
  getDesktopSystemInfo: vi.fn(async () => "macOS · 15.1"),
}));

import { invoke } from "@tauri-apps/api/core";
import { AboutSection } from "./AboutSection";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("AboutSection links", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
  });

  it("i link di Info si aprono nel browser di sistema", async () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root!.render(<AboutSection />));

    const links = Array.from(container.querySelectorAll<HTMLAnchorElement>('a[href^="https://"]'));
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "https://github.com/ManoloZocco/Lettera/releases",
      "https://github.com/ManoloZocco/Lettera#readme",
      "https://github.com/ManoloZocco/Lettera",
    ]);
    for (const link of links) {
      const click = new MouseEvent("click", { bubbles: true, cancelable: true });
      await act(async () => {
        link.dispatchEvent(click);
      });
      expect(click.defaultPrevented).toBe(true);
      expect(invoke).toHaveBeenCalledWith("open_external_url", { url: link.getAttribute("href") });
    }
  });
});
