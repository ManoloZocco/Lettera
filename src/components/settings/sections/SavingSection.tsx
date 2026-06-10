import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { open } from "@tauri-apps/plugin-dialog";
import { FolderOpen } from "lucide-react";
import { Select } from "@/components/ui/Select";
import { Toggle, SettingRow } from "@/components/settings/shared";
import { BackupRestorePanel } from "./BackupRestorePanel";

export function SavingSection() {
  const { t } = useTranslation();
  const autoSaveInterval = useAppStore((s) => s.settings.autoSaveInterval);
  const setAutoSaveInterval = useAppStore((s) => s.setAutoSaveInterval);
  const restoreSession = useAppStore((s) => s.settings.restoreSession);
  const setRestoreSession = useAppStore((s) => s.setRestoreSession);
  const backupFolder = useAppStore((s) => s.settings.backupFolder);
  const setBackupFolder = useAppStore((s) => s.setBackupFolder);
  const backupInterval = useAppStore((s) => s.settings.backupInterval);
  const setBackupInterval = useAppStore((s) => s.setBackupInterval);
  const syncFolder = useAppStore((s) => s.settings.syncFolder);
  const setSyncFolder = useAppStore((s) => s.setSyncFolder);

  const autoSaveOptions = useMemo(() => [
    { value: 0, label: t("settings.saving.off") },
    { value: 1000, label: t("settings.saving.1second") },
    { value: 2000, label: t("settings.saving.2seconds") },
    { value: 5000, label: t("settings.saving.5seconds") },
    { value: 15000, label: t("settings.saving.15seconds") },
    { value: 30000, label: t("settings.saving.30seconds") },
    { value: 60000, label: t("settings.saving.1minute") },
  ], [t]);

  const backupIntervalOptions = useMemo(() => [
    { value: 300000, label: t("settings.saving.every5minutes") },
    { value: 3600000, label: t("settings.saving.everyHour") },
    { value: 86400000, label: t("settings.saving.daily") },
  ], [t]);

  const handlePickFolder = async () => {
    try {
      const selected = await open({ directory: true, multiple: false });
      if (selected) {
        setBackupFolder(selected as string);
      }
    } catch (err) {
      console.error("Folder picker failed:", err);
    }
  };

  const handlePickSyncFolder = async () => {
    try {
      const selected = await open({ directory: true, multiple: false });
      if (selected) {
        setSyncFolder(selected as string);
      }
    } catch (err) {
      console.error("Sync folder picker failed:", err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Auto-save interval */}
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

      {/* Session restore */}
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

      {/* Backup folder */}
      <div className="space-y-2">
        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {t("settings.saving.backup")}
        </h3>
        <p className="text-[11px] text-muted-foreground/60">
          {t("settings.saving.backupDesc")}
        </p>

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={backupFolder}
              placeholder={t("settings.saving.noBackupFolder")}
              className="flex-1 h-8 px-2 text-xs rounded-md border border-border bg-background text-foreground outline-hidden focus:border-primary"
              readOnly
            />
            <button
              onClick={handlePickFolder}
              className="flex items-center gap-1 h-8 px-3 text-xs rounded-md border border-border bg-foreground/5 text-muted-foreground hover:bg-foreground/10 hover:text-foreground transition-colors"
            >
              <FolderOpen size={12} />
              {t("common.browse")}
            </button>
          </div>

          {backupFolder && (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-muted-foreground/60">{t("settings.saving.interval")}</span>
                <Select
                  value={backupInterval}
                  onChange={(val) => setBackupInterval(Number(val))}
                  options={backupIntervalOptions}
                  buttonClassName="h-7 w-32"
                />
              </div>

              <button
                onClick={() => setBackupFolder("")}
                className="text-[11px] text-muted-foreground/40 hover:text-muted-foreground transition-colors"
              >
                {t("settings.saving.disableBackup")}
              </button>
            </div>
          )}

          <BackupRestorePanel />
        </div>
      </div>

      {/* Sync folder */}
      <div className="space-y-2">
        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {t("settings.saving.sync")}
        </h3>
        <p className="text-[11px] text-muted-foreground/60">
          {t("settings.saving.syncDesc")}
        </p>

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={syncFolder}
              placeholder={t("settings.saving.noSyncFolder")}
              className="flex-1 h-8 px-2 text-xs rounded-md border border-border bg-background text-foreground outline-hidden focus:border-primary"
              readOnly
            />
            <button
              onClick={handlePickSyncFolder}
              className="flex items-center gap-1 h-8 px-3 text-xs rounded-md border border-border bg-foreground/5 text-muted-foreground hover:bg-foreground/10 hover:text-foreground transition-colors"
            >
              <FolderOpen size={12} />
              {t("common.browse")}
            </button>
          </div>

          {syncFolder && (
            <button
              onClick={() => setSyncFolder("")}
              className="text-[11px] text-muted-foreground/40 hover:text-muted-foreground transition-colors"
            >
              {t("settings.saving.disableSync")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
