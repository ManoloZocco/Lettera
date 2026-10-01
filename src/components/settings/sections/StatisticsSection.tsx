import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { getAllTimeWords } from "@/lib/writing-stats";

export function StatisticsSection() {
  const { t } = useTranslation();
  const dailyWordGoal = useAppStore((s) => s.settings.dailyWordGoal);
  const setDailyWordGoal = useAppStore((s) => s.setDailyWordGoal);
  const writingStats = useAppStore((s) => s.writingStats);

  const allTimeWords = getAllTimeWords(writingStats);

  return (
    <div className="space-y-6">
      {/* Daily word goal */}
      <div className="space-y-2">
        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {t("settings.statistics.dailyGoal")}
        </h3>
        <p className="text-[11px] text-muted-foreground">
          {t("settings.statistics.dailyGoalDesc")}
        </p>
        <div className="flex items-center gap-2">
          <input
            type="number"
            aria-label={t("settings.statistics.dailyGoal")}
            min={0}
            max={100000}
            step={100}
            value={dailyWordGoal}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              if (!isNaN(val) && val >= 0) setDailyWordGoal(val);
            }}
            className="w-24 h-8 px-2 text-xs rounded-md border border-control bg-background text-foreground outline-hidden focus:border-primary tabular-nums"
          />
          <span className="text-[11px] text-muted-foreground">{t("settings.statistics.wordsPerDay")}</span>
        </div>
      </div>

      {/* Stats summary */}
      <div className="space-y-2">
        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {t("settings.statistics.overview")}
        </h3>
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-lg bg-foreground/5">
            <div className="text-lg font-medium text-foreground tabular-nums">
              {writingStats.daily.length}
            </div>
            <div className="text-[11px] text-muted-foreground">{t("settings.statistics.daysTracked")}</div>
          </div>
          <div className="p-3 rounded-lg bg-foreground/5">
            <div className="text-lg font-medium text-foreground tabular-nums">
              {allTimeWords.toLocaleString()}
            </div>
            <div className="text-[11px] text-muted-foreground">{t("settings.statistics.totalWords")}</div>
          </div>
          <div className="p-3 rounded-lg bg-foreground/5">
            <div className="text-lg font-medium text-foreground tabular-nums">
              {writingStats.longestStreak}
            </div>
            <div className="text-[11px] text-muted-foreground">{t("settings.statistics.longestStreak")}</div>
          </div>
          <div className="p-3 rounded-lg bg-foreground/5">
            <div className="text-lg font-medium text-foreground tabular-nums">
              {writingStats.monthly.length}
            </div>
            <div className="text-[11px] text-muted-foreground">{t("settings.statistics.monthsArchived")}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
