/**
 * Starts the demo build: the in-browser backend answers Tauri's commands
 * before the app asks for anything. Imported by main.tsx in demo mode only.
 */
import { createAmbientHandlers } from "./ambient";
import { createBackend } from "./backend";
import { setDemoAssets } from "./local-file-url";
import { assets, seed } from "./seed";
import { setDemoBackend } from "./tauri-core";

/** The recordings carried next to the demo (scripts/sito/build-prova.sh), one per sound. */
export const DEMO_AMBIENT_IDS = ["rain-countryside", "storm-distant", "fireplace-crackle", "stream-gentle", "waves-steady", "cafe-tokyo"];

setDemoBackend({
  ...createBackend(seed),
  ...createAmbientHandlers({ baseUrl: "ambient/", ids: DEMO_AMBIENT_IDS }),
});
setDemoAssets(assets);
