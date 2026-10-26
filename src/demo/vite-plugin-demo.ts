import path from "node:path";
import type { Plugin } from "vite";

const demoDir = path.resolve(__dirname);
const localFileUrlModule = path.resolve(demoDir, "../lib/local-file-url");

/** The module the demo puts in place of each of these, for the app's modules. */
function replacement(id: string): string | null {
  if (id === "@tauri-apps/api/core") return path.join(demoDir, "tauri-core.ts");
  if (id === "@tauri-apps/api/event") return path.join(demoDir, "tauri-event.ts");
  // The `@/` alias may or may not be applied yet when this hook runs.
  if (id === "@/lib/local-file-url" || id.replace(/\.ts$/, "") === localFileUrlModule) {
    return path.join(demoDir, "local-file-url.ts");
  }
  return null;
}

/**
 * The demo build of Lettera, the one the website shows (`vite build --mode
 * demo`). Every module of the app that imports Tauri's core gets
 * src/demo/tauri-core.ts instead, whose `invoke` answers from a backend that
 * lives in the browser; events travel inside the page (tauri-event.ts), and
 * the local file URLs point at the demo's own files. The demo modules themselves get the real modules they wrap.
 */
export function demoPlugin(): Plugin {
  return {
    name: "lettera-demo",
    enforce: "pre",
    resolveId(id, importer) {
      if (importer && path.resolve(importer).startsWith(demoDir + path.sep)) return null;
      return replacement(id);
    },
    // The page starts from src/demo/main.ts: the backend first, then the app.
    // "pre", or the build would already have taken src/main.tsx as its entry.
    transformIndexHtml: {
      order: "pre",
      handler: (html) => html.replace('src="/src/main.tsx"', 'src="/src/demo/main.ts"'),
    },
  };
}
