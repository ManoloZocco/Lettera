import path from "node:path";
import type { Plugin } from "vite";

const demoDir = path.resolve(__dirname);

/**
 * The demo build of Lettera, the one the website shows (`vite build --mode
 * demo`): every module of the app that imports Tauri's core gets
 * src/demo/tauri-core.ts instead, whose `invoke` answers from a backend that
 * lives in the browser. The demo modules themselves get the real core.
 */
export function demoPlugin(): Plugin {
  return {
    name: "lettera-demo",
    enforce: "pre",
    resolveId(id, importer) {
      if (id !== "@tauri-apps/api/core") return null;
      if (importer && path.resolve(importer).startsWith(demoDir + path.sep)) return null;
      return path.join(demoDir, "tauri-core.ts");
    },
  };
}
