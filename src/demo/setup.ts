/**
 * Starts the demo build: the in-browser backend answers Tauri's commands
 * before the app asks for anything. Imported by main.tsx in demo mode only.
 */
import { createBackend } from "./backend";
import { setDemoAssets } from "./local-file-url";
import { assets, seed } from "./seed";
import { setDemoBackend } from "./tauri-core";

setDemoBackend(createBackend(seed));
setDemoAssets(assets);
