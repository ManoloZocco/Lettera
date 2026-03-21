import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/stores/app-store";
import { open } from "@tauri-apps/plugin-dialog";
import { FolderOpen } from "lucide-react";

export function SavingSection() {
  const { t } = useTranslation();
  const autoSaveInterval = useAppStore((s) => s.settings.autoSaveInterval);
  const setAutoSaveInterval = useAppStore((s) => s.setAutoSaveInterval);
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
        <h3 className="text-xs font-medium text-foreground-secondary uppercase tracking-wider">
          {t("settings.saving.autoSave")}
        </h3>
        <p className="text-[11px] text-foreground-secondary/60">
          {t("settings.saving.autoSaveDesc")}
        </p>
        <select
          value={autoSaveInterval}
          onChange={(e) => setAutoSaveInterval(parseInt(e.target.value, 10))}
          className="h-8 px-2 text-xs rounded-md border border-border bg-background text-foreground outline-none focus:border-accent cursor-pointer"
        >
          {autoSaveOptions.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {/* Backup folder */}
      <div className="space-y-2">
        <h3 className="text-xs font-medium text-foreground-secondary uppercase tracking-wider">
          {t("settings.saving.backup")}
        </h3>
        <p className="text-[11px] text-foreground-secondary/60">
          {t("settings.saving.backupDesc")}
        </p>

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={backupFolder}
              placeholder={t("settings.saving.noBackupFolder")}
              className="flex-1 h-8 px-2 text-xs rounded-md border border-border bg-background text-foreground outline-none focus:border-accent"
              readOnly
            />
            <button
              onClick={handlePickFolder}
              className="flex items-center gap-1 h-8 px-3 text-xs rounded-md border border-border bg-foreground/5 text-foreground-secondary hover:bg-foreground/10 hover:text-foreground transition-colors"
            >
              <FolderOpen size={12} />
              {t("common.browse")}
            </button>
          </div>

          {backupFolder && (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-foreground-secondary/60">{t("settings.saving.interval")}</span>
                <select
                  value={backupInterval}
                  onChange={(e) => setBackupInterval(parseInt(e.target.value, 10))}
                  className="h-7 px-2 text-[11px] rounded-md border border-border bg-background text-foreground outline-none focus:border-accent cursor-pointer"
                >
                  {backupIntervalOptions.map(({ value, label }) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={() => setBackupFolder("")}
                className="text-[11px] text-foreground-secondary/40 hover:text-foreground-secondary transition-colors"
              >
                {t("settings.saving.disableBackup")}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Sync folder */}
      <div className="space-y-2">
        <h3 className="text-xs font-medium text-foreground-secondary uppercase tracking-wider">
          {t("settings.saving.sync")}
        </h3>
        <p className="text-[11px] text-foreground-secondary/60">
          {t("settings.saving.syncDesc")}
        </p>

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={syncFolder}
              placeholder={t("settings.saving.noSyncFolder")}
              className="flex-1 h-8 px-2 text-xs rounded-md border border-border bg-background text-foreground outline-none focus:border-accent"
              readOnly
            />
            <button
              onClick={handlePickSyncFolder}
              className="flex items-center gap-1 h-8 px-3 text-xs rounded-md border border-border bg-foreground/5 text-foreground-secondary hover:bg-foreground/10 hover:text-foreground transition-colors"
            >
              <FolderOpen size={12} />
              {t("common.browse")}
            </button>
          </div>

          {syncFolder && (
            <button
              onClick={() => setSyncFolder("")}
              className="text-[11px] text-foreground-secondary/40 hover:text-foreground-secondary transition-colors"
            >
              {t("settings.saving.disableSync")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
