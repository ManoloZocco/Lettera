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
  return (
    <div className="space-y-6">
      <VaultBlock />
      <SavingBlock />
      <SyncBlock />
      <BackupBlock />
    </div>
  );
}
