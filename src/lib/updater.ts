import { toast } from "sonner";

/**
 * Progress events emitted by the Tauri updater while downloading and installing
 * an update bundle. Mirrors the shape returned by `downloadAndInstall`.
 */
type ProgressEvent =
  | { event: "Started"; data: { contentLength?: number } }
  | { event: "Progress"; data: { chunkLength: number } }
  | { event: "Finished" };

/**
 * Build-time PAT used to authenticate against a private GitHub repository
 * while the project is closed source. Gets dropped once the repo is public —
 * see `docs/RELEASING.md`.
 */
const PAT = (import.meta.env.VITE_UPDATE_PAT as string | undefined) ?? "";

function authHeaders(): Record<string, string> {
  return PAT ? { Authorization: `Bearer ${PAT}` } : {};
}

/**
 * Kick off a check-for-updates flow. Returns true if an update was found and
 * installed (after which a relaunch is requested); false if already on the
 * latest version or on error. Surfaces progress and errors via toasts.
 *
 * Toasts are intentionally English-only for now — beta update flow, i18n
 * pass comes later.
 */
export async function checkForUpdates(opts?: { silent?: boolean }): Promise<boolean> {
  try {
    const { check } = await import("@tauri-apps/plugin-updater");
    const update = await check({ headers: authHeaders() });

    if (!update) {
      if (!opts?.silent) toast.success("You're on the latest version.");
      return false;
    }

    const toastId = toast.loading(`Downloading update ${update.version}…`);
    let downloaded = 0;
    let total = 0;
    await update.downloadAndInstall((ev: ProgressEvent) => {
      if (ev.event === "Started") {
        total = ev.data.contentLength ?? 0;
      } else if (ev.event === "Progress") {
        downloaded += ev.data.chunkLength;
        if (total) {
          const pct = Math.min(100, Math.round((downloaded / total) * 100));
          toast.loading(`Downloading update ${update.version}… ${pct}%`, {
            id: toastId,
          });
        }
      } else if (ev.event === "Finished") {
        toast.success(`Update ${update.version} installed. Restarting…`, {
          id: toastId,
        });
      }
    });

    const { relaunch } = await import("@tauri-apps/plugin-process");
    await relaunch();
    return true;
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (!opts?.silent) toast.error(`Update check failed: ${message}`);
    return false;
  }
}

/** True when the updater plugin is reachable (i.e., we're in Tauri). */
export function isUpdaterAvailable(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}
