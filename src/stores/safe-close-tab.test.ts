import { beforeEach, describe, expect, it, vi } from "vitest";

const ask = vi.fn();
vi.mock("@tauri-apps/plugin-dialog", () => ({ ask: (...args: unknown[]) => ask(...args) }));

import { useAppStore } from "./app-store";
import { NEW_FILE } from "@/lib/path-utils";

/** Lets the dynamic `import()` inside safeCloseTab settle. */
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function seedTab(overrides: Record<string, unknown>) {
  const tab = {
    id: "tab-1",
    path: "/tmp/nota.md",
    content: "<p>ciao</p>",
    title: "nota",
    isUnsaved: true,
    ...overrides,
  };
  useAppStore.setState({
    panes: [
      { tabs: [tab], activeTabId: tab.id },
      { tabs: [], activeTabId: null },
    ] as never,
    tabs: [tab] as never,
    activeTabId: tab.id,
    activePaneIndex: 0,
    editor: null,
  } as never);
}

function seedUnsavedTab() {
  const tab = {
    id: "tab-1",
    path: "/tmp/nota.md",
    content: "<p>ciao</p>",
    title: "nota",
    isUnsaved: true,
  };
  useAppStore.setState({
    panes: [
      { tabs: [tab], activeTabId: tab.id },
      { tabs: [], activeTabId: null },
    ] as never,
    tabs: [tab] as never,
    activeTabId: tab.id,
    activePaneIndex: 0,
  });
}

describe("safeCloseTab", () => {
  beforeEach(() => {
    ask.mockReset();
    seedUnsavedTab();
  });

  it("asks once when the same tab is closed twice before the answer arrives", async () => {
    let answer: (v: boolean) => void = () => {};
    ask.mockReturnValue(new Promise<boolean>((resolve) => { answer = resolve; }));

    const first = useAppStore.getState().safeCloseTab("tab-1");
    await tick();
    const second = useAppStore.getState().safeCloseTab("tab-1");
    await tick();

    expect(ask).toHaveBeenCalledTimes(1);

    answer(true);
    await Promise.all([first, second]);

    expect(useAppStore.getState().panes[0].tabs).toHaveLength(0);
  });

  it("keeps the tab and allows a later attempt when the user cancels", async () => {
    ask.mockResolvedValueOnce(false);
    await useAppStore.getState().safeCloseTab("tab-1");
    await tick();
    expect(useAppStore.getState().panes[0].tabs).toHaveLength(1);

    ask.mockResolvedValueOnce(true);
    await useAppStore.getState().safeCloseTab("tab-1");
    expect(useAppStore.getState().panes[0].tabs).toHaveLength(0);
    expect(ask).toHaveBeenCalledTimes(2);
  });
});

describe("safeCloseTab on a never-saved tab", () => {
  beforeEach(() => {
    ask.mockReset();
  });

  it("closes an empty new document without asking", async () => {
    seedTab({ path: NEW_FILE, content: "<p></p>" });

    await useAppStore.getState().safeCloseTab("tab-1");
    await tick();

    expect(ask).not.toHaveBeenCalled();
    expect(useAppStore.getState().panes[0].tabs).toHaveLength(0);
  });

  it("closes a new document that was typed into and then emptied", async () => {
    seedTab({ path: NEW_FILE, content: "<p><br></p>" });

    await useAppStore.getState().safeCloseTab("tab-1");
    await tick();

    expect(ask).not.toHaveBeenCalled();
    expect(useAppStore.getState().panes[0].tabs).toHaveLength(0);
  });

  it("still asks when the new document has text", async () => {
    seedTab({ path: NEW_FILE, content: "<p>bozza</p>" });
    ask.mockResolvedValueOnce(true);

    await useAppStore.getState().safeCloseTab("tab-1");
    await tick();

    expect(ask).toHaveBeenCalledTimes(1);
  });

  it("still asks when the new document holds an image but no text", async () => {
    seedTab({ path: NEW_FILE, content: '<p><img src="localfile://x.png"></p>' });
    ask.mockResolvedValueOnce(true);

    await useAppStore.getState().safeCloseTab("tab-1");
    await tick();

    expect(ask).toHaveBeenCalledTimes(1);
  });

  it("still asks when a file that exists on disk was emptied", async () => {
    seedTab({ path: "/tmp/nota.md", content: "<p></p>" });
    ask.mockResolvedValueOnce(true);

    await useAppStore.getState().safeCloseTab("tab-1");
    await tick();

    expect(ask).toHaveBeenCalledTimes(1);
  });
});
