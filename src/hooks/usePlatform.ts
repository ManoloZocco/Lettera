import { useEffect, useState } from "react";
import { getDesktopPlatform, type Platform } from "@/lib/platform";

export type { Platform } from "@/lib/platform";

export function usePlatform(): Platform {
  const [platform, setPlatform] = useState<Platform>("windows");

  useEffect(() => {
    async function detect() {
      setPlatform(await getDesktopPlatform());
    }
    detect();
  }, []);

  return platform;
}
