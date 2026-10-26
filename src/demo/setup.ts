/**
 * Starts the demo build: the in-browser backend answers Tauri's commands
 * before the app asks for anything. Imported first by the demo's entry, main.ts.
 */
import { createAmbientHandlers } from "./ambient";
import ambientIds from "./ambient-ids.json";
import { createBackend } from "./backend";
import { compileAssets, compileHandlers } from "./compile";
import { setDemoAssets } from "./local-file-url";
import { assets, seed } from "./seed";
import { muteUntilAsked } from "./sound";
import { setDemoBackend } from "./tauri-core";

muteUntilAsked();
setDemoBackend({
  ...createBackend(seed),
  // The recordings carried next to the demo (scripts/sito/build-prova.sh):
  // each sound's first variant, the one the mixer starts with.
  ...createAmbientHandlers({ baseUrl: "ambient/", ids: ambientIds }),
  ...compileHandlers,
});
setDemoAssets({ ...assets, ...compileAssets });

// After the backend: the director's first reset already asks it for files.
void import("./start").then(({ startDirector }) => startDirector());
