/**
 * Writing statistics types and helpers.
 * Data is stored as one record per day in writing-stats.json.
 */

// ── Types ─────────────────────────────────────────────────

export interface DailyRecord {
  /** ISO date string "YYYY-MM-DD" */
  date: string;
  /** Total words written across all sessions */
  wordsWritten: number;
  /** Total active writing time in seconds */
  activeSeconds: number;
  /** Completed Pomodoro work sessions */
  pomodorosCompleted: number;
  /** File paths worked on (set-union across sessions) */
  filesWorkedOn: string[];
}

export interface MonthlyAggregate {
  /** "YYYY-MM" */
  month: string;
  totalWords: number;
  totalActiveSeconds: number;
  totalPomodoros: number;
  averageDailyWords: number;
  peakDayWords: number;
}

export interface WritingStats {
  /** Daily records, newest first, max 365 days */
  daily: DailyRecord[];
  /** Monthly aggregates for data older than 365 days */
  monthly: MonthlyAggregate[];
  /** Longest streak ever achieved (survives aggregation) */
  longestStreak: number;
}

export const DEFAULT_WRITING_STATS: WritingStats = {
  daily: [],
  monthly: [],
  longestStreak: 0,
};

// ── Date helpers ──────────────────────────────────────────

export function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

// ── Record helpers ────────────────────────────────────────

export function getTodayRecord(stats: WritingStats): DailyRecord | undefined {
  return stats.daily.find((r) => r.date === todayKey());
}

export function upsertDailyRecord(
  stats: WritingStats,
  date: string,
  wordsToAdd: number,
  secondsToAdd: number,
  files: string[],
  pomodorosToAdd: number = 0,
): WritingStats {
  const existing = stats.daily.find((r) => r.date === date);

  if (existing) {
    const updated: DailyRecord = {
      ...existing,
      wordsWritten: existing.wordsWritten + wordsToAdd,
      activeSeconds: existing.activeSeconds + secondsToAdd,
      pomodorosCompleted: (existing.pomodorosCompleted ?? 0) + pomodorosToAdd,
      filesWorkedOn: [...new Set([...existing.filesWorkedOn, ...files])],
    };
    return {
      ...stats,
      daily: stats.daily.map((r) => (r.date === date ? updated : r)),
    };
  }

  const newRecord: DailyRecord = {
    date,
    wordsWritten: wordsToAdd,
    activeSeconds: secondsToAdd,
    pomodorosCompleted: pomodorosToAdd,
    filesWorkedOn: files,
  };

  return {
    ...stats,
    daily: [newRecord, ...stats.daily],
  };
}

// ── Streak calculation ────────────────────────────────────

export function calculateCurrentStreak(daily: DailyRecord[], dailyGoal: number): number {
  if (dailyGoal <= 0 || daily.length === 0) return 0;

  // Sort by date descending
  const sorted = [...daily].sort((a, b) => b.date.localeCompare(a.date));
  const today = todayKey();

  let streak = 0;
  let expectedDate = today;

  for (const record of sorted) {
    if (record.date === expectedDate) {
      if (record.wordsWritten >= dailyGoal) {
        streak++;
        // Move expected date to previous day
        const d = new Date(expectedDate);
        d.setDate(d.getDate() - 1);
        expectedDate = d.toISOString().slice(0, 10);
      } else {
        // Today hasn't met goal yet — still counts as "in progress"
        if (record.date === today) {
          const d = new Date(expectedDate);
          d.setDate(d.getDate() - 1);
          expectedDate = d.toISOString().slice(0, 10);
          continue;
        }
        break;
      }
    } else if (record.date < expectedDate) {
      // Gap in dates — streak broken
      break;
    }
  }

  return streak;
}

export function calculateLongestStreak(daily: DailyRecord[], dailyGoal: number): number {
  if (dailyGoal <= 0 || daily.length === 0) return 0;

  const sorted = [...daily].sort((a, b) => a.date.localeCompare(b.date));
  let longest = 0;
  let current = 0;
  let expectedDate = "";

  for (const record of sorted) {
    if (record.wordsWritten < dailyGoal) {
      current = 0;
      expectedDate = "";
      continue;
    }

    if (expectedDate === "" || record.date === expectedDate) {
      current++;
      longest = Math.max(longest, current);
      const d = new Date(record.date);
      d.setDate(d.getDate() + 1);
      expectedDate = d.toISOString().slice(0, 10);
    } else {
      current = 1;
      const d = new Date(record.date);
      d.setDate(d.getDate() + 1);
      expectedDate = d.toISOString().slice(0, 10);
    }
  }

  return longest;
}

// ── Retention: aggregate old data ─────────────────────────

export function applyRetention(stats: WritingStats): WritingStats {
  const cutoff = daysAgo(365);

  const keep: DailyRecord[] = [];
  const toAggregate: DailyRecord[] = [];

  for (const record of stats.daily) {
    if (record.date >= cutoff) {
      keep.push(record);
    } else {
      toAggregate.push(record);
    }
  }

  if (toAggregate.length === 0) return stats;

  // Group by month
  const byMonth = new Map<string, DailyRecord[]>();
  for (const r of toAggregate) {
    const month = r.date.slice(0, 7);
    const existing = byMonth.get(month) ?? [];
    existing.push(r);
    byMonth.set(month, existing);
  }

  const newAggregates: MonthlyAggregate[] = [...stats.monthly];
  for (const [month, records] of byMonth) {
    // Skip if already aggregated
    if (newAggregates.some((a) => a.month === month)) continue;

    const totalWords = records.reduce((s, r) => s + r.wordsWritten, 0);
    const totalActiveSeconds = records.reduce((s, r) => s + r.activeSeconds, 0);
    const totalPomodoros = records.reduce((s, r) => s + (r.pomodorosCompleted ?? 0), 0);
    const peakDayWords = Math.max(...records.map((r) => r.wordsWritten));

    newAggregates.push({
      month,
      totalWords,
      totalActiveSeconds,
      totalPomodoros,
      averageDailyWords: Math.round(totalWords / records.length),
      peakDayWords,
    });
  }

  return {
    daily: keep,
    monthly: newAggregates.sort((a, b) => b.month.localeCompare(a.month)),
    longestStreak: stats.longestStreak,
  };
}

// ── Summaries for UI ──────────────────────────────────────

export function getLastNDays(daily: DailyRecord[], n: number): { date: string; words: number }[] {
  const map = new Map(daily.map((r) => [r.date, r]));
  const result: { date: string; words: number }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const date = daysAgo(i);
    result.push({ date, words: map.get(date)?.wordsWritten ?? 0 });
  }
  return result;
}

export function getAllTimeWords(stats: WritingStats): number {
  return (
    stats.daily.reduce((s, r) => s + r.wordsWritten, 0) +
    stats.monthly.reduce((s, m) => s + m.totalWords, 0)
  );
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
}

// ── Cross-device merge ───────────────────────────────────

/**
 * Merge two WritingStats objects from different devices.
 * Strategy:
 * - daily: for same date, take max of wordsWritten/activeSeconds, set-union filesWorkedOn
 * - monthly: for same month, take max of each aggregate field
 * - longestStreak: take the max
 */
export function mergeWritingStats(
  local: WritingStats,
  cloud: WritingStats,
): WritingStats {
  // Merge daily records (additive numeric counts, set-union lists).
  const dailyMap = new Map<string, DailyRecord>();

  for (const record of local.daily) {
    dailyMap.set(record.date, { ...record });
  }

  for (const record of cloud.daily) {
    const existing = dailyMap.get(record.date);
    if (existing) {
      dailyMap.set(record.date, {
        date: record.date,
        wordsWritten: existing.wordsWritten + record.wordsWritten,
        activeSeconds: existing.activeSeconds + record.activeSeconds,
        pomodorosCompleted: (existing.pomodorosCompleted ?? 0) + (record.pomodorosCompleted ?? 0),
        filesWorkedOn: [...new Set([...existing.filesWorkedOn, ...record.filesWorkedOn])],
      });
    } else {
      dailyMap.set(record.date, {
        ...record,
        pomodorosCompleted: record.pomodorosCompleted ?? 0,
      });
    }
  }

  const mergedDaily = [...dailyMap.values()].sort((a, b) => b.date.localeCompare(a.date));

  // Merge monthly aggregates (additive totals, peak is max; average recomputed best-effort).
  const daysInMonth = (month: string): number => {
    const [yStr, mStr] = month.split("-");
    const year = parseInt(yStr ?? "1970", 10);
    const monthIndex = (parseInt(mStr ?? "1", 10) - 1);
    return new Date(year, monthIndex + 1, 0).getDate();
  };

  const monthlyMap = new Map<string, MonthlyAggregate>();

  for (const agg of local.monthly) {
    monthlyMap.set(agg.month, { ...agg, totalPomodoros: agg.totalPomodoros ?? 0 });
  }

  for (const agg of cloud.monthly) {
    const existing = monthlyMap.get(agg.month);
    if (existing) {
      const totalWords = existing.totalWords + agg.totalWords;
      const totalActiveSeconds = existing.totalActiveSeconds + agg.totalActiveSeconds;
      const totalPomodoros = (existing.totalPomodoros ?? 0) + (agg.totalPomodoros ?? 0);
      const peakDayWords = Math.max(existing.peakDayWords, agg.peakDayWords);

      monthlyMap.set(agg.month, {
        month: agg.month,
        totalWords,
        totalActiveSeconds,
        totalPomodoros,
        averageDailyWords: Math.round(totalWords / daysInMonth(agg.month)),
        peakDayWords,
      });
    } else {
      monthlyMap.set(agg.month, { ...agg, totalPomodoros: agg.totalPomodoros ?? 0 });
    }
  }

  const mergedMonthly = [...monthlyMap.values()].sort((a, b) => b.month.localeCompare(a.month));

  return {
    daily: mergedDaily,
    monthly: mergedMonthly,
    longestStreak: Math.max(local.longestStreak, cloud.longestStreak),
  };
}
