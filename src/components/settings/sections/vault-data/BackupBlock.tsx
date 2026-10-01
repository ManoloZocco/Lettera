import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { open } from "@tauri-apps/plugin-dialog";
import { FolderOpen } from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { Select } from "@/components/ui/Select";
import { BackupRestorePanel } from "../BackupRestorePanel";
import { SettingRow, Toggle } from "../../shared";

export function BackupBlock() {
  const { t } = useTranslation();
  const backupFolder = useAppStore((s) => s.settings.backupFolder);
  const setBackupFolder = useAppStore((s) => s.setBackupFolder);
  const backupInterval = useAppStore((s) => s.settings.backupInterval);
  const setBackupInterval = useAppStore((s) => s.setBackupInterval);
  const versionHistory = useAppStore((s) => s.settings.versionHistory);
  const setVersionHistory = useAppStore((s) => s.setVersionHistory);
  const vaultFolder = useAppStore((s) => s.settings.vaultFolder);

  const backupIntervalOptions = useMemo(() => [
    { value: 300000, label: t("settings.saving.every5minutes") },
    { value: 3600000, label: t("settings.saving.everyHour") },
    { value: 86400000, label: t("settings.saving.daily") },
  ], [t]);

  const handlePickFolder = async () => {
    try {
      const selected = await open({ directory: true, multiple: false });
      if (selected) setBackupFolder(selected as string);
    } catch (err) {
      console.error("Folder picker failed:", err);
    }
  };

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
        {t("settings.saving.backup")}
      </h3>
      <p className="text-[11px] text-muted-foreground">
        {t("settings.saving.backupDesc")}
      </p>

      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={backupFolder}
            aria-label={t("settings.saving.backup")}
            placeholder={t("settings.saving.noBackupFolder")}
            className="flex-1 h-8 px-2 text-xs rounded-md border border-control bg-background text-foreground outline-hidden focus:border-primary"
            readOnly
          />
          <button
            type="button"
            onClick={handlePickFolder}
            aria-label={`${t("common.browse")} — ${t("settings.saving.backup")}`}
            className="flex items-center gap-1 h-8 px-3 text-xs rounded-md border border-border bg-foreground/5 text-muted-foreground hover:bg-foreground/10 hover:text-foreground transition-colors"
          >
            <FolderOpen aria-hidden="true" size={12} />
            {t("common.browse")}
          </button>
        </div>

        {backupFolder && (
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-muted-foreground">
                {t("settings.saving.interval")}
              </span>
              <Select
                value={backupInterval}
                onChange={(val) => setBackupInterval(Number(val))}
                options={backupIntervalOptions}
                label={t("settings.saving.interval")}
                buttonClassName="h-7 w-32"
              />
            </div>

            <button
              type="button"
              onClick={() => setBackupFolder("")}
              className="inline-flex h-6 items-center text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground transition-colors"
            >
              {t("settings.saving.disableBackup")}
            </button>
          </div>
        )}

        <SettingRow
          label={t("settings.saving.versionHistory")}
          description={
            vaultFolder
              ? t("settings.saving.versionHistoryDesc")
              : t("settings.saving.versionHistoryNeedsVault")
          }
        >
          <Toggle
            checked={versionHistory && Boolean(vaultFolder)}
            onChange={setVersionHistory}
            disabled={!vaultFolder}
          />
        </SettingRow>

        <BackupRestorePanel />
      </div>
    </div>
  );
}
