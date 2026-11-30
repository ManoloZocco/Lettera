import type { ReactNode } from "react";
import { useWriteReady } from "@/lib/write-ready";

/** Mounts its children only once the user can type (see src/lib/write-ready.ts). */
export function AfterWriteReady({ children }: { children: ReactNode }) {
  return useWriteReady() ? <>{children}</> : null;
}
