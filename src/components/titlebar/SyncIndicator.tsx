import { useTranslation } from "react-i18next";
import { useSyncStore } from "@/stores/sync-store";
import { Wifi, WifiOff } from "lucide-react";

export function SyncIndicator() {
  const { t } = useTranslation();
  const status = useSyncStore((s) => s.status);
  const pauseReason = useSyncStore((s) => s.pauseReason);

  // Status is kept fresh by the store's event listeners and polling (see
  // `initSync`), so there is nothing to fetch here. The wrapper is always in
  // the tree so a screen reader announces the changes inside it.
  let indicator: React.ReactNode = null;

  if (status.running && pauseReason) {
    // Connected but not moving anything: without a vault, or with one that is
    // not on this disk right now, there is no perimeter to sync. Saying so is
    // the point — silence here would read as "everything is fine".
    const text =
      pauseReason === "no-vault"
        ? t("sync.indicator.pausedNoVault")
        : t("sync.indicator.pausedMissingVault");
    indicator = (
      <div
        className="flex items-center gap-1 px-2 py-1 rounded-md text-xs text-amber-700 dark:text-amber-400"
        title={text}
      >
        <WifiOff className="h-3 w-3" aria-hidden="true" />
        <span className="sr-only">{`${t("sync.indicator.pausedStatus")}. ${text}`}</span>
      </div>
    );
  } else if (status.running) {
    const connected = status.peer_count > 0;
    const text = connected
      ? t("sync.indicator.connected", { peers: status.peer_count })
      : t("sync.indicator.waiting");
    indicator = (
      <div
        className={
          "flex items-center gap-1 px-2 py-1 rounded-md text-xs " +
          (connected
            ? "text-green-700 dark:text-green-400"
            : "text-muted-foreground")
        }
        title={text}
      >
        <Wifi className="h-3 w-3" aria-hidden="true" />
        <span aria-hidden="true" className="text-[10px]">{status.peer_count}</span>
        <span className="sr-only">{text}</span>
      </div>
    );
  }

  return (
    <div role="status" aria-live="polite">
      {indicator}
    </div>
  );
}
