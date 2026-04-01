import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";

export function PomodoroSection() {
  const { t } = useTranslation();
  const settings = useAppStore((s) => s.settings);
  const {
    setPomodoroWorkDuration,
    setPomodoroShortBreakDuration,
    setPomodoroLongBreakDuration,
    setPomodoroSessionsUntilLongBreak,
  } = useAppStore();

  return (
    <div className="space-y-6">
      {/* Work Duration */}
      <div className="space-y-2">
        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {t("settings.pomodoro.workDuration")}
        </h3>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={1}
            max={120}
            value={settings.pomodoroWorkDuration}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              if (!isNaN(val) && val > 0) setPomodoroWorkDuration(val);
            }}
            className="w-24 h-8 px-2 text-xs rounded-md border border-border bg-background text-foreground outline-hidden focus:border-primary tabular-nums"
          />
        </div>
      </div>

      {/* Short Break Duration */}
      <div className="space-y-2">
        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {t("settings.pomodoro.shortBreakDuration")}
        </h3>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={1}
            max={30}
            value={settings.pomodoroShortBreakDuration}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              if (!isNaN(val) && val > 0) setPomodoroShortBreakDuration(val);
            }}
            className="w-24 h-8 px-2 text-xs rounded-md border border-border bg-background text-foreground outline-hidden focus:border-primary tabular-nums"
          />
        </div>
      </div>

      {/* Long Break Duration */}
      <div className="space-y-2">
        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {t("settings.pomodoro.longBreakDuration")}
        </h3>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={1}
            max={60}
            value={settings.pomodoroLongBreakDuration}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              if (!isNaN(val) && val > 0) setPomodoroLongBreakDuration(val);
            }}
            className="w-24 h-8 px-2 text-xs rounded-md border border-border bg-background text-foreground outline-hidden focus:border-primary tabular-nums"
          />
        </div>
      </div>

      {/* Sessions until Long Break */}
      <div className="space-y-2">
        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {t("settings.pomodoro.sessionsUntilLongBreak")}
        </h3>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={1}
            max={10}
            value={settings.pomodoroSessionsUntilLongBreak}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              if (!isNaN(val) && val > 0) setPomodoroSessionsUntilLongBreak(val);
            }}
            className="w-24 h-8 px-2 text-xs rounded-md border border-border bg-background text-foreground outline-hidden focus:border-primary tabular-nums"
          />
        </div>
      </div>
    </div>
  );
}
