import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { SettingRow } from "../shared";

const INPUT_CLASS =
  "w-20 h-8 px-2 text-xs rounded-md border border-border bg-background text-foreground outline-hidden focus:border-primary tabular-nums";

/** The four Pomodoro numbers, one row each. */
export function PomodoroSection() {
  const { t } = useTranslation();
  const settings = useAppStore((s) => s.settings);
  const {
    setPomodoroWorkDuration,
    setPomodoroShortBreakDuration,
    setPomodoroLongBreakDuration,
    setPomodoroSessionsUntilLongBreak,
  } = useAppStore();

  const fields = [
    { labelKey: "settings.pomodoro.workDuration", max: 120, value: settings.pomodoroWorkDuration, set: setPomodoroWorkDuration },
    { labelKey: "settings.pomodoro.shortBreakDuration", max: 30, value: settings.pomodoroShortBreakDuration, set: setPomodoroShortBreakDuration },
    { labelKey: "settings.pomodoro.longBreakDuration", max: 60, value: settings.pomodoroLongBreakDuration, set: setPomodoroLongBreakDuration },
    { labelKey: "settings.pomodoro.sessionsUntilLongBreak", max: 10, value: settings.pomodoroSessionsUntilLongBreak, set: setPomodoroSessionsUntilLongBreak },
  ];

  return (
    <div className="space-y-4">
      {fields.map((field) => (
        <SettingRow key={field.labelKey} label={t(field.labelKey)}>
          <input
            type="number"
            aria-label={t(field.labelKey)}
            min={1}
            max={field.max}
            value={field.value}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              if (!isNaN(val) && val > 0) field.set(val);
            }}
            className={INPUT_CLASS}
          />
        </SettingRow>
      ))}
    </div>
  );
}
