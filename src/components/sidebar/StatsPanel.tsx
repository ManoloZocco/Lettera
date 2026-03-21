import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { useAppStore } from "@/stores/app-store";
import {
  getLastNDays,
  getAllTimeWords,
  getTodayRecord,
  calculateCurrentStreak,
  formatDuration,
} from "@/lib/writing-stats";
import { getFileName } from "@/lib/path-utils";
import { Flame, Calendar, TrendingUp } from "lucide-react";

type ViewMode = "daily" | "weekly" | "monthly";

const VIEW_TABS: { key: ViewMode; label: string }[] = [
  { key: "daily", label: "Today" },
  { key: "weekly", label: "Week" },
  { key: "monthly", label: "Month" },
];

/** Map a word count to a color intensity level (0-4) for the contribution grid */
function intensityLevel(words: number, maxWords: number): number {
  if (words === 0 || maxWords === 0) return 0;
  const ratio = words / maxWords;
  if (ratio < 0.25) return 1;
  if (ratio < 0.5) return 2;
  if (ratio < 0.75) return 3;
  return 4;
}

const INTENSITY_CLASSES = [
  "bg-foreground/5",
  "bg-accent/20",
  "bg-accent/40",
  "bg-accent/60",
  "bg-accent/80",
];

export function StatsPanel() {
  const writingStats = useAppStore((s) => s.writingStats);
  const dailyWordGoal = useAppStore((s) => s.settings.dailyWordGoal);
  const [viewMode, setViewMode] = useState<ViewMode>("daily");

  const todayRecord = getTodayRecord(writingStats);
  const currentStreak = useMemo(
    () => calculateCurrentStreak(writingStats.daily, dailyWordGoal),
    [writingStats.daily, dailyWordGoal],
  );

  const last7Days = useMemo(
    () => (viewMode === "weekly" ? getLastNDays(writingStats.daily, 7) : []),
    [writingStats.daily, viewMode],
  );
  const last30Days = useMemo(
    () => (viewMode === "monthly" ? getLastNDays(writingStats.daily, 30) : []),
    [writingStats.daily, viewMode],
  );

  const weeklyTotal = useMemo(() => last7Days.reduce((sum, d) => sum + d.words, 0), [last7Days]);
  const monthlyTotal = useMemo(() => last30Days.reduce((sum, d) => sum + d.words, 0), [last30Days]);
  const maxDayWords7 = useMemo(() => Math.max(...last7Days.map((d) => d.words), 1), [last7Days]);
  const maxDayWords30 = useMemo(() => Math.max(...last30Days.map((d) => d.words), 1), [last30Days]);
  const allTimeWords = useMemo(() => getAllTimeWords(writingStats), [writingStats]);

  return (
    <div className="flex flex-col h-full">
      {/* View mode tabs */}
      <div className="flex items-center gap-0.5 px-3 py-2 border-b border-border">
        {VIEW_TABS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setViewMode(key)}
            className={`px-2 py-1 rounded-md text-[11px] transition-colors ${
              viewMode === key
                ? "bg-foreground/10 text-foreground font-medium"
                : "text-foreground-secondary/50 hover:text-foreground-secondary"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        {/* ── Daily View ─────────────────────────── */}
        {viewMode === "daily" && (
          <>
            {/* Words today */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-wider text-foreground-secondary/50">
                  Words today
                </span>
                <span className="text-sm font-medium text-foreground tabular-nums">
                  {(todayRecord?.wordsWritten ?? 0).toLocaleString()}
                </span>
              </div>

              {dailyWordGoal > 0 && (
                <div className="space-y-1">
                  <div className="w-full h-1.5 rounded-full bg-foreground/5 overflow-hidden">
                    <motion.div
                      className={`h-full rounded-full ${
                        (todayRecord?.wordsWritten ?? 0) >= dailyWordGoal
                          ? "bg-green-500"
                          : "bg-accent"
                      }`}
                      initial={{ width: 0 }}
                      animate={{
                        width: `${Math.min(100, Math.round(((todayRecord?.wordsWritten ?? 0) / dailyWordGoal) * 100))}%`,
                      }}
                      transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-foreground-secondary/40">
                    <span>0</span>
                    <span>{dailyWordGoal.toLocaleString()} goal</span>
                  </div>
                </div>
              )}
            </div>

            {/* Active time */}
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wider text-foreground-secondary/50">
                Active time
              </span>
              <span className="text-xs text-foreground-secondary">
                {formatDuration(todayRecord?.activeSeconds ?? 0)}
              </span>
            </div>

            {/* Files worked on */}
            {todayRecord && todayRecord.filesWorkedOn.length > 0 && (
              <div className="space-y-1">
                <span className="text-[10px] uppercase tracking-wider text-foreground-secondary/50">
                  Files
                </span>
                <div className="space-y-0.5">
                  {todayRecord.filesWorkedOn.map((f) => (
                    <div
                      key={f}
                      className="text-[10px] text-foreground-secondary/60 truncate"
                      title={f}
                    >
                      {getFileName(f)}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* ── Weekly View ────────────────────────── */}
        {viewMode === "weekly" && (
          <>
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wider text-foreground-secondary/50">
                This week
              </span>
              <span className="text-sm font-medium text-foreground tabular-nums">
                {weeklyTotal.toLocaleString()} words
              </span>
            </div>

            {/* Bar chart */}
            <div className="flex items-end gap-1 h-20">
              {last7Days.map(({ date, words }) => {
                const height = maxDayWords7 > 0 ? (words / maxDayWords7) * 100 : 0;
                const dayLabel = new Date(date + "T12:00:00").toLocaleDateString(undefined, {
                  weekday: "short",
                });
                return (
                  <div
                    key={date}
                    className="flex-1 flex flex-col items-center gap-0.5"
                    title={`${dayLabel}: ${words.toLocaleString()} words`}
                  >
                    <span className="text-[8px] text-foreground-secondary/40 tabular-nums">
                      {words > 0 ? words.toLocaleString() : ""}
                    </span>
                    <div className="w-full flex items-end" style={{ height: "60px" }}>
                      <motion.div
                        className="w-full rounded-t bg-accent/60"
                        initial={{ height: 0 }}
                        animate={{ height: `${Math.max(height > 0 ? 4 : 0, height)}%` }}
                        transition={{ type: "spring", stiffness: 300, damping: 30, delay: 0.05 }}
                      />
                    </div>
                    <span className="text-[8px] text-foreground-secondary/40">
                      {dayLabel.slice(0, 2)}
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* ── Monthly View ───────────────────────── */}
        {viewMode === "monthly" && (
          <>
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wider text-foreground-secondary/50">
                Last 30 days
              </span>
              <span className="text-sm font-medium text-foreground tabular-nums">
                {monthlyTotal.toLocaleString()} words
              </span>
            </div>

            {/* Contribution grid: 5 rows × 6 cols */}
            <div className="grid grid-cols-6 gap-1">
              {last30Days.map(({ date, words }) => {
                const level = intensityLevel(words, maxDayWords30);
                const dayLabel = new Date(date + "T12:00:00").toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                });
                return (
                  <div
                    key={date}
                    className={`aspect-square rounded-sm ${INTENSITY_CLASSES[level]} cursor-default`}
                    title={`${dayLabel}: ${words.toLocaleString()} words`}
                  />
                );
              })}
            </div>

            {/* Legend */}
            <div className="flex items-center gap-1 justify-end">
              <span className="text-[8px] text-foreground-secondary/30">Less</span>
              {INTENSITY_CLASSES.map((cls, i) => (
                <div
                  key={i}
                  className={`w-2.5 h-2.5 rounded-sm ${cls}`}
                />
              ))}
              <span className="text-[8px] text-foreground-secondary/30">More</span>
            </div>
          </>
        )}

        {/* ── Streaks (always visible) ───────────── */}
        {dailyWordGoal > 0 && (
          <div className="pt-3 border-t border-border space-y-2">
            <div className="flex items-center gap-1.5">
              <Flame size={12} className="text-orange-500" />
              <span className="text-[10px] uppercase tracking-wider text-foreground-secondary/50">
                Streaks
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col items-center p-2 rounded-lg bg-foreground/5">
                <span className="text-lg font-medium text-foreground tabular-nums">
                  {currentStreak}
                </span>
                <span className="text-[9px] text-foreground-secondary/50">Current</span>
              </div>
              <div className="flex flex-col items-center p-2 rounded-lg bg-foreground/5">
                <span className="text-lg font-medium text-foreground tabular-nums">
                  {writingStats.longestStreak}
                </span>
                <span className="text-[9px] text-foreground-secondary/50">Longest</span>
              </div>
            </div>
          </div>
        )}

        {/* ── Quick stats summary ────────────────── */}
        <div className="pt-3 border-t border-border space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-foreground-secondary/40 flex items-center gap-1">
              <Calendar size={10} />
              Days tracked
            </span>
            <span className="text-[10px] text-foreground-secondary/60 tabular-nums">
              {writingStats.daily.length}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-foreground-secondary/40 flex items-center gap-1">
              <TrendingUp size={10} />
              All-time words
            </span>
            <span className="text-[10px] text-foreground-secondary/60 tabular-nums">
              {allTimeWords.toLocaleString()}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
