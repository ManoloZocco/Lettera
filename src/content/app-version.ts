/**
 * The version and build date of this build, apart from the release notes:
 * the app shell needs the version at startup, while the notes themselves
 * (tens of KB of text) are only read by the What's New dialog and the About
 * panel, which load on demand.
 */

/**
 * Build-time fallback. Prefer the runtime value from Tauri's
 * `@tauri-apps/api/app` `getVersion()` when available, then
 * `import.meta.env.VITE_APP_VERSION`, then this constant.
 */
const ENV_VERSION = (
  import.meta.env as unknown as { VITE_APP_VERSION?: string }
).VITE_APP_VERSION;

export const CURRENT_VERSION: string = ENV_VERSION ?? "0.1.0";

/**
 * ISO timestamp of the commit this build was produced from. Populated at
 * build-time via `VITE_BUILD_DATE` (see release-build.yml); `undefined` for
 * unreleased dev builds, where callers should fall back to the newest
 * hand-written `RELEASE_NOTES` entry's date instead.
 */
export const BUILD_DATE: string | undefined = (
  import.meta.env as unknown as { VITE_BUILD_DATE?: string }
).VITE_BUILD_DATE;
