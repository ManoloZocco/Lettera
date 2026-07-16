import { useEffect } from "react";
import { useSyncStore } from "@/stores/sync-store";
import { Wifi } from "lucide-react";

export function SyncIndicator() {
  const { status, refreshStatus } = useSyncStore();

  // Refresh status on mount
  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  if (!status.running) {
    return null;
  }

  return (
    <div
      className="flex items-center gap-1 px-2 py-1 rounded-md text-xs text-green-600 dark:text-green-400"
      title={`Sync attivo: ${status.peer_count} peer connessi`}
    >
      <Wifi className="h-3 w-3" />
      <span className="text-[10px]">{status.peer_count}</span>
    </div>
  );
}
