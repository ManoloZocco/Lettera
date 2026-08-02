import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { Select } from "@/components/ui/Select";
import { Toggle, SettingRow } from "@/components/settings/shared";

export function SavingBlock() {
  const { t } = useTranslation();
  const autoSaveInterval = useAppStore((s) => s.settings.autoSaveInterval);
  const setAutoSaveInterval = useAppStore((s) => s.setAutoSaveInterval);
  const restoreSession = useAppStore((s) => s.settings.restoreSession);
  const setRestoreSession = useAppStore((s) => s.setRestoreSession);

  const autoSaveOptions = useMemo(() => [
    { value: 0, label: t("settings.saving.off") },
    { value: 1000, label: t("settings.saving.1second") },
    { value: 2000, label: t("settings.saving.2seconds") },
    { value: 5000, label: t("settings.saving.5seconds") },
    { value: 15000, label: t("settings.saving.15seconds") },
    { value: 30000, label: t("settings.saving.30seconds") },
    { value: 60000, label: t("settings.saving.1minute") },
  ], [t]);

  return (
    <>
      <div className="space-y-2">
        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {t("settings.saving.autoSave")}
        </h3>
        <p className="text-[11px] text-muted-foreground/60">
          {t("settings.saving.autoSaveDesc")}
        </p>
        <Select
          value={autoSaveInterval}
          onChange={(val) => setAutoSaveInterval(Number(val))}
          options={autoSaveOptions}
        />
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {t("settings.saving.session", "Session")}
        </h3>
        <SettingRow
          label={t("settings.saving.restoreSession", "Resume where you left off")}
          description={t(
            "settings.saving.restoreSessionDesc",
            "Reopen your tabs, split layout and workspace folder on launch.",
          )}
        >
          <Toggle checked={restoreSession} onChange={setRestoreSession} />
        </SettingRow>
      </div>
    </>
  );
}
