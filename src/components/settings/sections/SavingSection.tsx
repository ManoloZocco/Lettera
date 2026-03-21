import { useAppStore } from "@/stores/app-store";
import { open } from "@tauri-apps/plugin-dialog";
import { FolderOpen } from "lucide-react";

const AUTO_SAVE_OPTIONS = [
  { value: 0, label: "Off" },
  { value: 1000, label: "1 second" },
  { value: 2000, label: "2 seconds" },
  { value: 5000, label: "5 seconds" },
  { value: 15000, label: "15 seconds" },
  { value: 30000, label: "30 seconds" },
  { value: 60000, label: "1 minute" },
];

const BACKUP_INTERVAL_OPTIONS = [
  { value: 300000, label: "Every 5 minutes" },
  { value: 3600000, label: "Every hour" },
  { value: 86400000, label: "Daily" },
];

export function SavingSection() {
  const autoSaveInterval = useAppStore((s) => s.settings.autoSaveInterval);
  const setAutoSaveInterval = useAppStore((s) => s.setAutoSaveInterval);
  const backupFolder = useAppStore((s) => s.settings.backupFolder);
  const setBackupFolder = useAppStore((s) => s.setBackupFolder);
  const backupInterval = useAppStore((s) => s.settings.backupInterval);
  const setBackupInterval = useAppStore((s) => s.setBackupInterval);
  const syncFolder = useAppStore((s) => s.settings.syncFolder);
  const setSyncFolder = useAppStore((s) => s.setSyncFolder);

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
          Auto-save
        </h3>
        <p className="text-[11px] text-foreground-secondary/60">
          Automatically save your work after a period of inactivity. Files are always saved when you
          switch away from the window, regardless of this setting.
        </p>
        <select
          value={autoSaveInterval}
          onChange={(e) => setAutoSaveInterval(parseInt(e.target.value, 10))}
          className="h-8 px-2 text-xs rounded-md border border-border bg-background text-foreground outline-none focus:border-accent cursor-pointer"
        >
          {AUTO_SAVE_OPTIONS.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {/* Backup folder */}
      <div className="space-y-2">
        <h3 className="text-xs font-medium text-foreground-secondary uppercase tracking-wider">
          Backup
        </h3>
        <p className="text-[11px] text-foreground-secondary/60">
          Periodically back up your open files to a folder. Each backup creates a timestamped
          snapshot. Old backups are automatically cleaned up (keeps last 50 or 30 days).
        </p>

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={backupFolder}
              placeholder="No backup folder selected"
              className="flex-1 h-8 px-2 text-xs rounded-md border border-border bg-background text-foreground outline-none focus:border-accent"
              readOnly
            />
            <button
              onClick={handlePickFolder}
              className="flex items-center gap-1 h-8 px-3 text-xs rounded-md border border-border bg-foreground/5 text-foreground-secondary hover:bg-foreground/10 hover:text-foreground transition-colors"
            >
              <FolderOpen size={12} />
              Browse
            </button>
          </div>

          {backupFolder && (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-foreground-secondary/60">Interval:</span>
                <select
                  value={backupInterval}
                  onChange={(e) => setBackupInterval(parseInt(e.target.value, 10))}
                  className="h-7 px-2 text-[11px] rounded-md border border-border bg-background text-foreground outline-none focus:border-accent cursor-pointer"
                >
                  {BACKUP_INTERVAL_OPTIONS.map(({ value, label }) => (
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
                Disable backup
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Sync folder */}
      <div className="space-y-2">
        <h3 className="text-xs font-medium text-foreground-secondary uppercase tracking-wider">
          Sync
        </h3>
        <p className="text-[11px] text-foreground-secondary/60">
          Choose a cloud folder (Dropbox, OneDrive, iCloud Drive, Google Drive, etc.)
          to sync settings, shortcuts, snippets, and writing stats across devices.
          Changes are saved automatically.
        </p>

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={syncFolder}
              placeholder="No sync folder selected"
              className="flex-1 h-8 px-2 text-xs rounded-md border border-border bg-background text-foreground outline-none focus:border-accent"
              readOnly
            />
            <button
              onClick={handlePickSyncFolder}
              className="flex items-center gap-1 h-8 px-3 text-xs rounded-md border border-border bg-foreground/5 text-foreground-secondary hover:bg-foreground/10 hover:text-foreground transition-colors"
            >
              <FolderOpen size={12} />
              Browse
            </button>
          </div>

          {syncFolder && (
            <button
              onClick={() => setSyncFolder("")}
              className="text-[11px] text-foreground-secondary/40 hover:text-foreground-secondary transition-colors"
            >
              Disable sync
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
