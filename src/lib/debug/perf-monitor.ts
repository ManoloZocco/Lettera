export interface PerfMetric {
  name: string;
  startTime: number;
  duration: number;
}

class PerfMonitor {
  private measures: Map<string, PerfMetric> = new Map();

  mark(name: string) {
    if (typeof window !== "undefined" && window.performance) {
      window.performance.mark(name);
    }
  }

  measure(name: string, startMark: string, endMark: string) {
    if (typeof window !== "undefined" && window.performance) {
      try {
        window.performance.measure(name, startMark, endMark);
        const entries = window.performance.getEntriesByName(name);
        const lastEntry = entries[entries.length - 1];
        if (lastEntry) {
          this.measures.set(name, {
            name,
            startTime: lastEntry.startTime,
            duration: lastEntry.duration,
          });
        }
      } catch (e) {
        // Mark might not exist yet (e.g. during rapid dev reloads)
      }
    }
  }

  getMetrics(): PerfMetric[] {
    return Array.from(this.measures.values());
  }

  clear() {
    this.measures.clear();
    if (typeof window !== "undefined" && window.performance) {
      window.performance.clearMarks();
      window.performance.clearMeasures();
    }
  }
}

export const perfMonitor = new PerfMonitor();
