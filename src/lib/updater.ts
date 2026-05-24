import { toast } from "sonner";
import { invoke } from "@tauri-apps/api/core";
import type { UpdateChannel } from "@/stores/app-store";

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
const GITHUB_OWNER = "ManoloZocco";
const GITHUB_REPO = "lettera-releases";
const STABLE_CHANNEL = "stable" as const;

function authHeaders(): Record<string, string> {
  return PAT ? { Authorization: `Bearer ${PAT}` } : {};
}

function authHeaderEntries(): Array<[string, string]> {
  if (!PAT) return [];
  return [["Authorization", `Bearer ${PAT}`]];
}

type ChannelRelease = {
  tag_name: string;
  prerelease: boolean;
  draft: boolean;
};

function isTagForChannel(tag: string, channel: Exclude<UpdateChannel, "stable">): boolean {
  if (channel === "dev") {
    return tag.includes("-dev") || tag.includes("-test");
  }
  if (channel === "beta") {
    return tag.includes("-beta");
  }
  const marker = `-${channel}`;
  return tag.includes(marker);
}

async function resolveChannelManifestEndpoint(
  channel: Exclude<UpdateChannel, "stable">,
): Promise<string> {
  const releasesUrl = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases?per_page=50`;
  const response = await fetch(releasesUrl, {
    headers: {
      Accept: "application/vnd.github+json",
      ...authHeaders(),
    },
  });
  if (!response.ok) {
    throw new Error(`GitHub releases lookup failed (${response.status})`);
  }

  const releases = (await response.json()) as ChannelRelease[];
  const match = releases.find(
    (release) =>
      !release.draft
      && release.prerelease
      && isTagForChannel(release.tag_name, channel),
  );

  if (!match) {
    throw new Error(`No published ${channel} release found`);
  }

  return `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/download/${match.tag_name}/latest.json`;
}

async function installStableUpdate(opts?: { silent?: boolean }): Promise<boolean> {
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
}

async function installChannelUpdate(
  channel: Exclude<UpdateChannel, "stable">,
  opts?: { silent?: boolean },
): Promise<boolean> {
  const endpoint = await resolveChannelManifestEndpoint(channel);
  const toastId = opts?.silent ? undefined : toast.loading(`Checking ${channel} updates…`);

  const installedVersion = await invoke<string | null>(
    "check_and_install_update_from_endpoint",
    {
      endpoint,
      headers: authHeaderEntries(),
    },
  );

  if (!installedVersion) {
    if (!opts?.silent) {
      toast.success(`You're on the latest ${channel} version.`, { id: toastId });
    }
    return false;
  }

  if (!opts?.silent) {
    toast.success(`Update ${installedVersion} installed. Restarting…`, { id: toastId });
  }
  const { relaunch } = await import("@tauri-apps/plugin-process");
  await relaunch();
  return true;
}

/**
 * Kick off a check-for-updates flow. Returns true if an update was found and
 * installed (after which a relaunch is requested); false if already on the
 * latest version or on error. Surfaces progress and errors via toasts.
 *
 * Toasts are intentionally English-only for now — beta update flow, i18n
 * pass comes later.
 */
export async function checkForUpdates(
  opts?: { silent?: boolean; channel?: UpdateChannel },
): Promise<boolean> {
  try {
    const channel = opts?.channel ?? STABLE_CHANNEL;
    if (channel === STABLE_CHANNEL) {
      return await installStableUpdate(opts);
    }
    return await installChannelUpdate(channel, opts);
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
