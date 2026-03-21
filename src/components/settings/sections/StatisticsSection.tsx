import { useAppStore } from "@/stores/app-store";
import { getAllTimeWords } from "@/lib/writing-stats";

export function StatisticsSection() {
  const dailyWordGoal = useAppStore((s) => s.settings.dailyWordGoal);
  const setDailyWordGoal = useAppStore((s) => s.setDailyWordGoal);
  const writingStats = useAppStore((s) => s.writingStats);

  const allTimeWords = getAllTimeWords(writingStats);

  return (
    <div className="space-y-6">
      {/* Daily word goal */}
      <div className="space-y-2">
        <h3 className="text-xs font-medium text-foreground-secondary uppercase tracking-wider">
          Daily Word Goal
        </h3>
        <p className="text-[11px] text-foreground-secondary/60">
          Set a daily word count target. Progress is tracked across all sessions and shown in the
          status bar and stats panel. Set to 0 to disable.
        </p>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={0}
            max={100000}
            step={100}
            value={dailyWordGoal}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              if (!isNaN(val) && val >= 0) setDailyWordGoal(val);
            }}
            className="w-24 h-8 px-2 text-xs rounded-md border border-border bg-background text-foreground outline-none focus:border-accent tabular-nums"
          />
          <span className="text-[11px] text-foreground-secondary/50">words per day</span>
        </div>
      </div>

      {/* Stats summary */}
      <div className="space-y-2">
        <h3 className="text-xs font-medium text-foreground-secondary uppercase tracking-wider">
          Overview
        </h3>
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-lg bg-foreground/5">
            <div className="text-lg font-medium text-foreground tabular-nums">
              {writingStats.daily.length}
            </div>
            <div className="text-[10px] text-foreground-secondary/50">Days tracked</div>
          </div>
          <div className="p-3 rounded-lg bg-foreground/5">
            <div className="text-lg font-medium text-foreground tabular-nums">
              {allTimeWords.toLocaleString()}
            </div>
            <div className="text-[10px] text-foreground-secondary/50">Total words</div>
          </div>
          <div className="p-3 rounded-lg bg-foreground/5">
            <div className="text-lg font-medium text-foreground tabular-nums">
              {writingStats.longestStreak}
            </div>
            <div className="text-[10px] text-foreground-secondary/50">Longest streak</div>
          </div>
          <div className="p-3 rounded-lg bg-foreground/5">
            <div className="text-lg font-medium text-foreground tabular-nums">
              {writingStats.monthly.length}
            </div>
            <div className="text-[10px] text-foreground-secondary/50">Months archived</div>
          </div>
        </div>
      </div>
    </div>
  );
}
