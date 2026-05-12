export type Platform = "macos" | "windows" | "linux";

export function platformFromFamily(family: string): Platform {
  if (family === "macos") return "macos";
  if (family === "windows") return "windows";
  return "linux";
}

export async function getDesktopPlatform(): Promise<Platform> {
  try {
    const { platform } = await import("@tauri-apps/plugin-os");
    return platformFromFamily(platform());
  } catch {
    const ua = navigator.userAgent.toLowerCase();
    if (ua.includes("mac")) return "macos";
    if (ua.includes("win")) return "windows";
    return "linux";
  }
}

export async function getDesktopSystemInfo(): Promise<string> {
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    return await invoke<string>("get_system_info");
  } catch {
    return `os: ${navigator.platform}, userAgent: ${navigator.userAgent}`;
  }
}
