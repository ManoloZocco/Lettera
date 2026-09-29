import { toast } from "sonner";
import { Channel, invoke } from "@tauri-apps/api/core";
import { relaunch } from "@tauri-apps/plugin-process";
import i18n from "@/i18n";
import type { UpdateChannel } from "@/stores/app-store";

const STABLE_CHANNEL = "stable" as const;

/**
 * Where an in-app update has got to. The first three come from the native
 * side (`UpdateEvent` in src-tauri/src/commands/updates.rs); `restarting` is
 * added here, right before the relaunch.
 */
export type UpdateProgress =
  | { type: "checking" }
  | { type: "downloading"; version: string; downloaded: number; total: number | null }
  | { type: "installing"; version: string }
  | { type: "restarting"; version: string };

/** Share of the download done, in [0, 1]; null when it can't be measured. */
export function updateProgressFraction(progress: UpdateProgress): number | null {
  if (progress.type !== "downloading" || !progress.total) return null;
  return Math.min(1, progress.downloaded / progress.total);
}

function megabytes(bytes: number): string {
  return new Intl.NumberFormat(i18n.language, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(bytes / 1_048_576);
}

/** One line saying what the update is doing right now. */
export function describeUpdateProgress(progress: UpdateProgress): string {
  switch (progress.type) {
    case "checking":
      return i18n.t("update.connecting");
    case "downloading": {
      const fraction = updateProgressFraction(progress);
      if (fraction === null) {
        return i18n.t("update.downloadingBytes", {
          version: progress.version,
          done: megabytes(progress.downloaded),
        });
      }
      return i18n.t("update.downloadingPercent", {
        version: progress.version,
        percent: Math.floor(fraction * 100),
        done: megabytes(progress.downloaded),
        total: megabytes(progress.total ?? 0),
      });
    }
    case "installing":
      return i18n.t("update.installing", { version: progress.version });
    case "restarting":
      return i18n.t("update.restarting");
  }
}

/**
 * Downloads and installs the newest build on `channel`, reporting each step
 * to `onProgress`, then relaunches. Resolves to null when there is nothing to
 * install; throws when the check, the download or the install fails, so the
 * caller decides how to show the error.
 */
export async function installUpdate(
  channel: UpdateChannel,
  onProgress: (progress: UpdateProgress) => void,
): Promise<string | null> {
  const events = new Channel<UpdateProgress>();
  events.onmessage = onProgress;
  const version = await invoke<string | null>("check_and_install_channel_update", {
    channel,
    onEvent: events,
  });
  if (!version) return null;
  onProgress({ type: "restarting", version });
  await relaunch();
  return version;
}

/**
 * Check-and-install flow for the menu and the About pane, reported through a
 * single toast that follows the download. Returns true if an update was
 * installed (the app is then relaunching).
 */
export async function checkForUpdates(opts?: { channel?: UpdateChannel }): Promise<boolean> {
  const toastId = toast.loading(i18n.t("update.connecting"));
  try {
    const version = await installUpdate(opts?.channel ?? STABLE_CHANNEL, (progress) => {
      toast.loading(describeUpdateProgress(progress), { id: toastId });
    });
    if (!version) {
      toast.success(i18n.t("update.upToDate"), { id: toastId });
      return false;
    }
    return true;
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    toast.error(i18n.t("update.failed", { message }), { id: toastId });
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
