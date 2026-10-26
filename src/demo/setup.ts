/**
 * Starts the demo build: the in-browser backend answers Tauri's commands
 * before the app asks for anything. Imported by main.tsx in demo mode only.
 */
import { createAmbientHandlers } from "./ambient";
import { createBackend } from "./backend";
import { compileAssets, compileHandlers } from "./compile";
import { setDemoAssets } from "./local-file-url";
import { assets, seed } from "./seed";
import { setDemoBackend } from "./tauri-core";

/** The recordings carried next to the demo (scripts/sito/build-prova.sh): each sound's first variant, the one the mixer starts with. */
export const DEMO_AMBIENT_IDS = ["rain-countryside", "storm-balcony", "fireplace-room", "stream-gentle", "waves-steady", "cafe-crowded"];

setDemoBackend({
  ...createBackend(seed),
  ...createAmbientHandlers({ baseUrl: "ambient/", ids: DEMO_AMBIENT_IDS }),
  ...compileHandlers,
});
setDemoAssets({ ...assets, ...compileAssets });

// After the backend: the director's first reset already asks it for files.
void import("./start").then(({ startDirector }) => startDirector());
