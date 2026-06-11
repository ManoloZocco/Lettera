import { toast } from "sonner";
import { invoke } from "@tauri-apps/api/core";
import type { UpdateChannel } from "@/stores/app-store";

const STABLE_CHANNEL = "stable" as const;

/**
 * Kick off a check-for-updates flow. Returns true if an update was found and
 * installed (after which a relaunch is requested); false if already on the
 * latest version or on error. Surfaces progress and errors via toasts.
 */
export async function checkForUpdates(
  opts?: { silent?: boolean; channel?: UpdateChannel },
): Promise<boolean> {
  try {
    const channel = opts?.channel ?? STABLE_CHANNEL;
    const toastId = opts?.silent ? undefined : toast.loading(`Checking ${channel} updates…`);

    const installedVersion = await invoke<string | null>(
      "check_and_install_channel_update",
      {
        channel,
      },
    );

    if (!installedVersion) {
      if (!opts?.silent) {
        toast.success(`You're on the latest version.`, { id: toastId });
      }
      return false;
    }

    if (!opts?.silent) {
      toast.success(`Update ${installedVersion} installed. Restarting…`, { id: toastId });
    }
    const { relaunch } = await import("@tauri-apps/plugin-process");
    await relaunch();
    return true;
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (!opts?.silent) {
      toast.error(`Update check failed: ${message}`);
    }
    return false;
  }
}

/**
 * Silently checks if an update is available. Returns the version string if
 * found, null otherwise. Never throws — errors are swallowed silently.
 */
export async function silentCheckForUpdates(
  channel: UpdateChannel = "stable",
): Promise<string | null> {
  try {
    if (!isUpdaterAvailable()) return null;
    const version = await invoke<string | null>("check_channel_update_available", { channel });
    return version ?? null;
  } catch {
    return null;
  }
}

/** True when the updater plugin is reachable (i.e., we're in Tauri). */
export function isUpdaterAvailable(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}
