import { useTranslation } from "react-i18next";
import { Info } from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { VaultBlock } from "./VaultBlock";
import { SavingBlock } from "./SavingBlock";
import { SyncBlock } from "./SyncBlock";
import { BackupBlock } from "./BackupBlock";

/**
 * One place for everything about where the user's words live: the vault that
 * bounds them, saving them now, syncing them elsewhere, backing up what they
 * were before. Each block owns its own state; this only sets the order.
 */
export function VaultDataSection() {
  const { t } = useTranslation();
  // The cloud-folder field used to live here. Anyone who had one deserves to
  // be told where it went rather than find the control simply missing.
  const syncFolderMigrated = useAppStore((s) => s.settings.syncFolderMigrated);

  return (
    <div className="space-y-6">
      {syncFolderMigrated && (
        <div className="flex items-start gap-2 p-3 rounded-lg border border-border bg-foreground/5">
          <Info aria-hidden="true" className="h-4 w-4 shrink-0 mt-0.5 text-muted-foreground" />
          <p className="text-caption text-muted-foreground">
            {t("settings.vaultData.legacySyncNotice")}
          </p>
        </div>
      )}
      <VaultBlock />
      <SavingBlock />
      <SyncBlock />
      <BackupBlock />
    </div>
  );
}
