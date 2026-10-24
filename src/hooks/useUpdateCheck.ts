import { useEffect } from "react";
import { useAppStore } from "@/stores/app-store";
import { silentCheckForUpdates, UPDATE_AVAILABLE_EVENT } from "@/lib/updater";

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

  // A check run from the settings window shows its result here, in the
  // update banner, where installing can save the open documents first.
  useEffect(() => {
    let cancelled = false;
    let unlisten: (() => void) | null = null;
    void import("@tauri-apps/api/event")
      .then(({ listen }) =>
        listen<{ version: string }>(UPDATE_AVAILABLE_EVENT, (event) => {
          setPendingUpdate({ version: event.payload.version });
        }),
      )
      .then((fn) => {
        if (cancelled) fn();
        else unlisten = fn;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [setPendingUpdate]);
}
