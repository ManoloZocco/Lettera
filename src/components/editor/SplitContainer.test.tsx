import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAppStore, type Tab, type PaneState } from "@/stores/app-store";

// Regression test for the remount bug fixed alongside this file: toggling
// split mode used to change Pane 0's DOM parent chain (direct child of
// .split-shell vs nested in .split-container > .split-pane), which made
// React treat it as a different element and unmount/remount TipTapEditor —
// destroying the ProseMirror instance on every split toggle. Mount count
// must stay at 1 for pane 0 across the whole none → split → none cycle.

const mountCounts = new Map<string, number>();

vi.mock("./TipTapEditor", () => ({
  TipTapEditor: ({ paneIndex }: { paneIndex: 0 | 1 }) => {
    const id = `pane-${paneIndex}`;
    useEffect(() => {
      mountCounts.set(id, (mountCounts.get(id) ?? 0) + 1);
    }, [id]);
    return <div data-testid={`tiptap-${paneIndex}`} />;
  },
}));

vi.mock("./PaneTabBar", () => ({
  PaneTabBar: () => <div data-testid="pane-tab-bar" />,
}));

vi.mock("./StatusBar", () => ({
  StatusBar: () => <div data-testid="status-bar" />,
}));

const { SplitContainer } = await import("./SplitContainer");

function makeTab(overrides: Partial<Tab> = {}): Tab {
  return {
    id: `tab-${Math.random().toString(36).slice(2, 8)}`,
    path: `/test/file-${Math.random().toString(36).slice(2, 8)}.md`,
    content: "<p>content</p>",
    title: "Test",
    isUnsaved: false,
    ...overrides,
  };
}

describe("SplitContainer — mount stability across split toggle", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  beforeEach(() => {
    mountCounts.clear();
    useAppStore.setState(useAppStore.getInitialState());
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    container?.remove();
    root = null;
    container = null;
  });

  it("keeps pane 0's editor mounted through none → split → none", () => {
    const tab = makeTab({ id: "t1", path: "/a.md" });
    const panes: [PaneState, PaneState] = [
      { tabs: [tab], activeTabId: tab.id },
      { tabs: [], activeTabId: null },
    ];
    useAppStore.setState({
      splitMode: "none",
      panes,
      activePaneIndex: 0,
      splitRatio: 0.5,
    });

    act(() => {
      root!.render(<SplitContainer />);
    });
    expect(mountCounts.get("pane-0")).toBe(1);

    act(() => {
      useAppStore.getState().toggleSplit();
    });
    expect(mountCounts.get("pane-0")).toBe(1);

    act(() => {
      useAppStore.getState().toggleSplitOrientation();
    });
    expect(mountCounts.get("pane-0")).toBe(1);

    act(() => {
      useAppStore.getState().closeSplit();
    });
    expect(mountCounts.get("pane-0")).toBe(1);
  });

  it("gives the divider a keyboard route and names the panes", () => {
    const tab = makeTab({ id: "t1", path: "/a.md" });
    useAppStore.setState({
      splitMode: "horizontal",
      panes: [
        { tabs: [tab], activeTabId: tab.id },
        { tabs: [], activeTabId: null },
      ],
      activePaneIndex: 0,
      splitRatio: 0.5,
    });
    act(() => {
      root!.render(<SplitContainer />);
    });

    const divider = container!.querySelector<HTMLElement>('[role="separator"]')!;
    expect(divider.tabIndex).toBe(0);
    expect(divider.getAttribute("aria-valuenow")).toBe("50");

    act(() => {
      divider.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    });
    expect(useAppStore.getState().splitRatio).toBeCloseTo(0.52);

    act(() => {
      divider.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
    });
    expect(useAppStore.getState().splitRatio).toBeCloseTo(0.5);

    const regions = Array.from(container!.querySelectorAll('[role="region"]')).map((e) =>
      e.getAttribute("aria-label"),
    );
    expect(regions).toHaveLength(2);
  });
});
