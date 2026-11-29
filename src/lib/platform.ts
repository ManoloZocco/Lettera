export type Platform = "macos" | "windows" | "linux";

function platformFromFamily(family: string): Platform {
  if (family === "macos") return "macos";
  if (family === "windows") return "windows";
  return "linux";
}

/**
 * Translation key for the "show this file in the system file manager" action.
 * The macOS wording names Finder, which does not exist elsewhere.
 */
export function revealLabelKey(platform: Platform): string {
  if (platform === "windows") return "sidebar.contextMenu.revealWindows";
  if (platform === "linux") return "sidebar.contextMenu.revealLinux";
  return "sidebar.contextMenu.reveal";
}

export async function getDesktopPlatform(): Promise<Platform> {
  try {
    const { platform } = await import("@tauri-apps/plugin-os");
    return platformFromFamily(platform());
  } catch {
    return browserPlatform();
  }
}

/** The platform a plain browser reports, as in the website's demo. */
export function browserPlatform(): Platform {
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes("mac")) return "macos";
  if (ua.includes("win")) return "windows";
  return "linux";
}

export async function getDesktopSystemInfo(): Promise<string> {
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    return await invoke<string>("get_system_info");
  } catch {
    return `os: ${navigator.platform}, userAgent: ${navigator.userAgent}`;
  }
}
