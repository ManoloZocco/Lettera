import { useEffect } from "react";
import { useAppStore } from "@/stores/app-store";
import { silentCheckForUpdates } from "@/lib/updater";

const CHECK_DELAY_MS = 3000; // wait 3s after mount before hitting the network

export function useUpdateCheck() {
  const updateChannel = useAppStore((s) => s.settings.updateChannel);
  const setPendingUpdate = useAppStore((s) => s.setPendingUpdate);

  useEffect(() => {
    if (import.meta.env.DEV) return;
    const timer = setTimeout(async () => {
      const version = await silentCheckForUpdates(updateChannel);
      if (version) {
        setPendingUpdate({ version });
      }
    }, CHECK_DELAY_MS);
    return () => clearTimeout(timer);
  }, [updateChannel, setPendingUpdate]);
}
