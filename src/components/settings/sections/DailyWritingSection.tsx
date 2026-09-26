import { useTranslation } from "react-i18next";
import { SearchableBlock, SettingsGroupTitle } from "../shared";
import { StatisticsSection } from "./StatisticsSection";
import { PomodoroSection } from "./PomodoroSection";

/**
 * The daily routine of writing: the word goal with what has been written so
 * far, and the Pomodoro timer. Two tabs of a handful of fields each, now one.
 */
export function DailyWritingSection() {
  const { t } = useTranslation();
  return (
    <div className="space-y-8">
      <StatisticsSection />
      <SearchableBlock
        terms={[
          t("settings.pomodoro.title"),
          t("settings.pomodoro.workDuration"),
          t("settings.pomodoro.shortBreakDuration"),
          t("settings.pomodoro.longBreakDuration"),
          t("settings.pomodoro.sessionsUntilLongBreak"),
        ]}
      >
        <div className="space-y-4 pt-6 border-t border-border">
          <SettingsGroupTitle>{t("settings.pomodoro.title", "Pomodoro")}</SettingsGroupTitle>
          <PomodoroSection />
        </div>
      </SearchableBlock>
    </div>
  );
}
