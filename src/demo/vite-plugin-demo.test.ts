import path from "node:path";
import { describe, expect, it } from "vitest";
import { demoPlugin } from "./vite-plugin-demo";

const root = path.resolve(__dirname, "../..");
const resolve = (id: string, importer?: string) => {
  const hook = demoPlugin().resolveId as (id: string, importer?: string) => string | null;
  return hook(id, importer);
};

describe("il plugin della versione di prova", () => {
  it("dà all'app il core di Tauri con l'invoke finto", () => {
    expect(resolve("@tauri-apps/api/core", path.join(root, "src/lib/tauri.ts"))).toBe(
      path.join(root, "src/demo/tauri-core.ts"),
    );
  });

  it("lascia il core vero al modulo finto, che lo avvolge", () => {
    expect(resolve("@tauri-apps/api/core", path.join(root, "src/demo/tauri-core.ts"))).toBeNull();
  });

  it("dà all'app gli eventi che viaggiano nella pagina", () => {
    expect(resolve("@tauri-apps/api/event", path.join(root, "src/App.tsx"))).toBe(path.join(root, "src/demo/tauri-event.ts"));
  });

  it("non tocca gli altri moduli", () => {
    expect(resolve("@tauri-apps/api/window", path.join(root, "src/App.tsx"))).toBeNull();
    expect(resolve("react", path.join(root, "src/App.tsx"))).toBeNull();
  });

  it("dà all'app gli indirizzi dei file della prova", () => {
    const demoUrls = path.join(root, "src/demo/local-file-url.ts");
    expect(resolve("@/lib/local-file-url", path.join(root, "src/lib/markdown.ts"))).toBe(demoUrls);
    expect(resolve(path.join(root, "src/lib/local-file-url"), path.join(root, "src/lib/markdown.ts"))).toBe(demoUrls);
    expect(resolve("@/lib/local-file-url", path.join(root, "src/demo/local-file-url.ts"))).toBeNull();
  });
  it("fa partire la pagina dalla prova, che prepara il backend e poi carica l'app", () => {
    const hook = demoPlugin().transformIndexHtml as { order: string; handler: (html: string) => string };
    expect(hook.order).toBe("pre");
    const transform = hook.handler;
    expect(transform('<script type="module" src="/src/main.tsx"></script>')).toBe(
      '<script type="module" src="/src/demo/main.ts"></script>',
    );
  });
});
