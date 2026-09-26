import { useTranslation } from "react-i18next";
import { useSyncStore } from "@/stores/sync-store";
import { Wifi, WifiOff } from "lucide-react";

export function SyncIndicator() {
  const { t } = useTranslation();
  const status = useSyncStore((s) => s.status);
  const pauseReason = useSyncStore((s) => s.pauseReason);

  // Status is kept fresh by the store's event listeners and polling (see
  // `initSync`), so there is nothing to fetch here.
  if (!status.running) {
    return null;
  }

  // Connected but not moving anything: without a vault, or with one that is
  // not on this disk right now, there is no perimeter to sync. Saying so is
  // the point — silence here would read as "everything is fine".
  if (pauseReason) {
    return (
      <div
        className="flex items-center gap-1 px-2 py-1 rounded-md text-xs text-amber-600 dark:text-amber-400"
        title={
          pauseReason === "no-vault"
            ? t("sync.indicator.pausedNoVault")
            : t("sync.indicator.pausedMissingVault")
        }
      >
        <WifiOff className="h-3 w-3" />
      </div>
    );
  }

  const connected = status.peer_count > 0;

  return (
    <div
      className={
        "flex items-center gap-1 px-2 py-1 rounded-md text-xs " +
        (connected
          ? "text-green-600 dark:text-green-400"
          : "text-muted-foreground")
      }
      title={
        connected
          ? t("sync.indicator.connected", { peers: status.peer_count })
          : t("sync.indicator.waiting")
      }
    >
      <Wifi className="h-3 w-3" />
      <span className="text-[10px]">{status.peer_count}</span>
    </div>
  );
}
