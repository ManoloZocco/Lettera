import { beforeEach, describe, expect, it } from "vitest";
import { useAppStore, type Tab } from "@/stores/app-store";
import { NEW_FILE } from "@/lib/path-utils";
import { computeMenuAvailability } from "./menu-bridge";

function untitledCode(overrides: Partial<Tab> = {}): Tab {
  return {
    id: "code-1",
    path: NEW_FILE,
    title: "Senza titolo",
    content: "# Titolo\n",
    isUnsaved: true,
    kind: "code",
    codeLanguage: "markdown",
    textEncoding: { encoding: "utf-8", bom: false },
    ...overrides,
  };
}

/** Shows `tab` as the only, active tab, the way the app holds it. */
function showActive(tab: Tab, extra: Partial<ReturnType<typeof useAppStore.getState>> = {}): void {
  useAppStore.setState({
    panes: [{ tabs: [tab], activeTabId: tab.id }, { tabs: [], activeTabId: null }],
    tabs: [tab],
    activeTabId: tab.id,
    currentFile: tab.path,
    isUnsaved: tab.isUnsaved,
    ...extra,
  });
}

describe("Save in the menu", () => {
  beforeEach(() => {
    useAppStore.setState(useAppStore.getInitialState());
  });

  it("is enabled for an untitled Markdown code tab with text to save", () => {
    showActive(untitledCode());
    expect(computeMenuAvailability().canSave).toBe(true);
  });

  it("is enabled for an untitled rich document with text to save", () => {
    showActive(untitledCode({ kind: undefined, content: "<p>ciao</p>" }), { editor: {} as never });
    expect(computeMenuAvailability().canSave).toBe(true);
  });

  it("is disabled when the untitled document has nothing to save", () => {
    showActive(untitledCode({ isUnsaved: false }), { isUnsaved: false });
    expect(computeMenuAvailability().canSave).toBe(false);
  });
});
