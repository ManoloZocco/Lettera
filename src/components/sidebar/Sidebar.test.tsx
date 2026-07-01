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
