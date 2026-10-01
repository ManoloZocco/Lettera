import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { describe, expect, it, afterEach, vi } from "vitest";
import { useAppStore } from "@/stores/app-store";
import { Sidebar } from "./Sidebar";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (_key: string, fallback?: string) => fallback ?? _key }),
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

describe("Sidebar tableSettings tab", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(() => {
    if (root) {
      act(() => {
        root?.unmount();
      });
    }
    container?.remove();
    root = null;
    container = null;
    useAppStore.setState({ isCursorInTable: false, sidebarActiveTab: "files" });
  });

  function render() {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root?.render(<Sidebar />);
    });
  }

  it("does not render the table settings tab by default", () => {
    useAppStore.setState({
      tabs: [{ id: "t1", path: "a.md", content: "", title: "a", isUnsaved: false }],
      activeTabId: "t1",
    });
    render();
    expect(container?.textContent).not.toContain("sidebar.tableSettings");
  });

  it("shows the table settings tab when isCursorInTable is true, and switches to it when manually selected", () => {
    useAppStore.setState({
      tabs: [{ id: "t1", path: "a.md", content: "", title: "a", isUnsaved: false }],
      activeTabId: "t1",
      isCursorInTable: true,
    });
    render();
    expect(container?.textContent).toContain("sidebar.tableSettings");

    act(() => {
      useAppStore.getState().setSidebarActiveTab("tableSettings");
    });
    // Panel renders (empty until an editor is set on the store, but the tab body mounts).
    expect(useAppStore.getState().sidebarActiveTab).toBe("tableSettings");
  });

  it("does not auto-switch the active tab when isCursorInTable becomes true", () => {
    useAppStore.setState({
      tabs: [{ id: "t1", path: "a.md", content: "", title: "a", isUnsaved: false }],
      activeTabId: "t1",
      isCursorInTable: false,
      sidebarActiveTab: "outline",
    });
    render();
    expect(useAppStore.getState().sidebarActiveTab).toBe("outline");

    act(() => {
      useAppStore.setState({ isCursorInTable: true });
    });
    // Entering a table is incidental to editing and must not force a tab switch.
    expect(useAppStore.getState().sidebarActiveTab).toBe("outline");
  });
});

describe("Sidebar accessibility", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
    useAppStore.setState({ sidebarOpen: true, sidebarActiveTab: "files", tabs: [], activeTabId: null });
  });

  function render() {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root?.render(<Sidebar />);
    });
  }

  const oneTab = { id: "t1", path: "a.md", content: "", title: "a", isUnsaved: false };

  it("takes a closed sidebar out of the tab order and the accessibility tree", () => {
    useAppStore.setState({ tabs: [oneTab], activeTabId: "t1", sidebarOpen: false });
    render();
    const aside = container!.querySelector("aside")!;
    expect(aside.getAttribute("aria-hidden")).toBe("true");
    expect((aside.firstElementChild as HTMLElement & { inert: boolean }).inert).toBe(true);
  });

  it("makes an open sidebar reachable again", () => {
    useAppStore.setState({ tabs: [oneTab], activeTabId: "t1", sidebarOpen: true });
    render();
    const aside = container!.querySelector("aside")!;
    expect(aside.getAttribute("aria-hidden")).toBe("false");
    expect((aside.firstElementChild as HTMLElement & { inert: boolean }).inert).toBe(false);
  });

  it("exposes its panels as tabs with the open one selected", () => {
    useAppStore.setState({ tabs: [oneTab], activeTabId: "t1", sidebarActiveTab: "outline" });
    render();
    const tabs = Array.from(container!.querySelectorAll<HTMLElement>('[role="tab"]'));
    expect(tabs.length).toBeGreaterThan(1);
    const selected = tabs.filter((t) => t.getAttribute("aria-selected") === "true");
    expect(selected).toHaveLength(1);
    expect(selected[0]!.textContent).toContain("sidebar.outline");
    // One tab stop for the whole list.
    expect(tabs.filter((t) => t.tabIndex === 0)).toHaveLength(1);
  });

  it("gives the width handle a keyboard route", () => {
    useAppStore.setState({ tabs: [oneTab], activeTabId: "t1", sidebarOpen: true });
    useAppStore.getState().setSidebarWidth(260);
    render();
    const handle = container!.querySelector<HTMLElement>('[role="separator"]')!;
    expect(handle.tabIndex).toBe(0);
    act(() => {
      handle.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    });
    expect(useAppStore.getState().settings.sidebarWidth).toBe(276);
    act(() => {
      handle.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
    });
    expect(useAppStore.getState().settings.sidebarWidth).toBe(260);
  });
});

