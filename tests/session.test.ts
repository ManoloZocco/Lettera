import { describe, it, expect } from "vitest";
import { useAppStore } from "../src/stores/app-store";
import {
  buildSessionSnapshot,
  isValidSession,
  sessionHasContent,
  type PersistedSession,
} from "../src/lib/session";
import { NEW_FILE } from "../src/lib/path-utils";

function makeSession(overrides: Partial<PersistedSession> = {}): PersistedSession {
  return {
    version: 1,
    currentFolder: "/work/novel",
    sidebarOpen: true,
    splitMode: "none",
    splitRatio: 0.5,
    activePaneIndex: 0,
    panes: [
      { paths: ["/work/novel/ch1.md"], activePath: "/work/novel/ch1.md" },
      { paths: [], activePath: null },
    ],
    ...overrides,
  };
}

describe("buildSessionSnapshot", () => {
  it("captures open file paths, active tab and layout", () => {
    useAppStore.setState({
      currentFolder: "/work/novel",
      sidebarOpen: true,
      splitMode: "horizontal",
      splitRatio: 0.6,
      activePaneIndex: 1,
      panes: [
        {
          tabs: [
            { id: "t1", path: "/work/novel/ch1.md", content: "", title: "ch1", isUnsaved: false },
            { id: "t2", path: "/work/novel/ch2.md", content: "", title: "ch2", isUnsaved: true },
          ],
          activeTabId: "t2",
        },
        {
          tabs: [{ id: "t3", path: "/work/novel/notes.md", content: "", title: "notes", isUnsaved: false }],
          activeTabId: "t3",
        },
      ],
    });

    const snapshot = buildSessionSnapshot(useAppStore.getState());
    expect(snapshot.version).toBe(1);
    expect(snapshot.currentFolder).toBe("/work/novel");
    expect(snapshot.splitMode).toBe("horizontal");
    expect(snapshot.splitRatio).toBe(0.6);
    expect(snapshot.activePaneIndex).toBe(1);
    expect(snapshot.panes[0].paths).toEqual(["/work/novel/ch1.md", "/work/novel/ch2.md"]);
    expect(snapshot.panes[0].activePath).toBe("/work/novel/ch2.md");
    expect(snapshot.panes[1].paths).toEqual(["/work/novel/notes.md"]);
  });

  it("excludes unsaved scratch documents (NEW_FILE)", () => {
    useAppStore.setState({
      panes: [
        {
          tabs: [
            { id: "t1", path: NEW_FILE, content: "draft", title: "Untitled", isUnsaved: true },
            { id: "t2", path: "/work/a.md", content: "", title: "a", isUnsaved: false },
          ],
          activeTabId: "t1",
        },
        { tabs: [], activeTabId: null },
      ],
    });

    const snapshot = buildSessionSnapshot(useAppStore.getState());
    expect(snapshot.panes[0].paths).toEqual(["/work/a.md"]);
    // Active tab is a scratch doc — fall back to the first persistable path.
    expect(snapshot.panes[0].activePath).toBe("/work/a.md");
  });
});

describe("isValidSession", () => {
  it("accepts a well-formed session", () => {
    expect(isValidSession(makeSession())).toBe(true);
  });

  it("rejects malformed payloads", () => {
    expect(isValidSession(null)).toBe(false);
    expect(isValidSession({})).toBe(false);
    expect(isValidSession(makeSession({ version: 2 as unknown as 1 }))).toBe(false);
    expect(
      isValidSession({ ...makeSession(), panes: [{ paths: [123] }, { paths: [] }] }),
    ).toBe(false);
  });
});

describe("sessionHasContent", () => {
  it("is true only when at least one pane has files", () => {
    expect(sessionHasContent(makeSession())).toBe(true);
    expect(
      sessionHasContent(
        makeSession({
          panes: [
            { paths: [], activePath: null },
            { paths: [], activePath: null },
          ],
        }),
      ),
    ).toBe(false);
  });
});
