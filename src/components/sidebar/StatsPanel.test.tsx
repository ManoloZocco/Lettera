import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAppStore } from "@/stores/app-store";
import { todayKey } from "@/lib/writing-stats";
import { StatsPanel } from "./StatsPanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "it" },
  }),
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

// Ten words typed in this session, not yet flushed to the store.
vi.mock("@/hooks/useSessionStats", async () => {
  const { getTodayRecord } = await import("@/lib/writing-stats");
  return { getWordsToday: (stats: Parameters<typeof getTodayRecord>[0]) => (getTodayRecord(stats)?.wordsWritten ?? 0) + 10 };
});

describe("StatsPanel charts", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
  });

  function render() {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root?.render(<StatsPanel />));
  }

  const open = (label: string) => {
    const tab = Array.from(container!.querySelectorAll<HTMLElement>('[role="tab"]')).find((t) => t.textContent === label)!;
    act(() => tab.click());
  };

  it("gives the week chart a table of its numbers and hides the bars from assistive technology", () => {
    render();
    open("stats.week");
    const table = container!.querySelector("table")!;
    expect(table.querySelector("caption")?.textContent).toBe("stats.thisWeek");
    expect(table.querySelectorAll("tbody tr")).toHaveLength(7);
    expect(container!.querySelector('[role="img"]')).toBeNull();
    expect(container!.querySelector('[aria-hidden="true"].flex.items-end')).not.toBeNull();
  });

  it("does the same for the 30 days grid", () => {
    render();
    open("stats.month");
    expect(container!.querySelectorAll("table tbody tr")).toHaveLength(30);
    expect(container!.querySelector('[role="img"]')).toBeNull();
  });

  it("counts today's words typed in this session, as the status bar does", () => {
    const stats = useAppStore.getState().writingStats;
    useAppStore.getState().setWritingStats({
      ...stats,
      daily: [{ date: todayKey(), wordsWritten: 493, activeSeconds: 0, pomodorosCompleted: 0, filesWorkedOn: [] }],
    });
    render();
    expect(container!.textContent).toContain("503");
    useAppStore.getState().setWritingStats(stats);
  });
});
