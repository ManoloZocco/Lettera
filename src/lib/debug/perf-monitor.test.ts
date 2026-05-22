import { describe, it, expect, beforeEach } from "vitest";
import { perfMonitor } from "./perf-monitor";

describe("PerfMonitor", () => {
  beforeEach(() => {
    perfMonitor.clear();
  });

  it("should record marks and measures correctly", () => {
    perfMonitor.mark("test-start");
    perfMonitor.mark("test-end");
    perfMonitor.measure("test-duration", "test-start", "test-end");
    
    const metrics = perfMonitor.getMetrics();
    const testMetric = metrics.find(m => m.name === "test-duration");
    expect(testMetric).toBeDefined();
    expect(typeof testMetric?.startTime).toBe("number");
    expect(typeof testMetric?.duration).toBe("number");
  });
});
