import { useEffect, useState } from "react";

export type Platform = "macos" | "windows" | "linux";

export function usePlatform(): Platform {
  const [platform, setPlatform] = useState<Platform>("windows");

  useEffect(() => {
    async function detect() {
      try {
        const { platform: osPlatform } = await import("@tauri-apps/plugin-os");
        const p = osPlatform();
        if (p === "macos") setPlatform("macos");
        else if (p === "windows") setPlatform("windows");
        else setPlatform("linux");
      } catch {
        // Fallback for dev mode without Tauri
        const ua = navigator.userAgent.toLowerCase();
        if (ua.includes("mac")) setPlatform("macos");
        else if (ua.includes("win")) setPlatform("windows");
        else setPlatform("linux");
      }
    }
    detect();
  }, []);

  return platform;
}
