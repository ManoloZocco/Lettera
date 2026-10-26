/**
 * The Compile dialog in the demo: Chrome cannot run in a browser, so the
 * preview is a PDF made beforehand by the real command from the demo's own
 * project (scripts/sito/compila-prova.mjs), served next to the demo.
 */
import type { DemoHandler } from "./tauri-core";

/** Where the app thinks the preview PDF is. */
export const COMPILE_PREVIEW_PATH = "/Lettera/cache/compile_preview.pdf";

const pdf = import.meta.glob<string>("./seed/compila.pdf", { query: "?url", import: "default", eager: true });

/** The served preview, by the path the app asks for (none until it has been made). */
export const compileAssets: Record<string, string> = Object.fromEntries(
  Object.values(pdf).map((url) => [COMPILE_PREVIEW_PATH, url]),
);

export const compileHandlers: Record<string, DemoHandler> = {
  pdf_engine_available: () => true,
  compile_project_to_pdf: (args: unknown) => {
    // Kept for scripts/sito/compila-prova.mjs, which hands them to the real command.
    (window as unknown as { __compilaArgs?: unknown }).__compilaArgs = args;
    return COMPILE_PREVIEW_PATH;
  },
};
