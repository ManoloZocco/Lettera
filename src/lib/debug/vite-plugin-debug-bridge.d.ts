import type { Plugin } from "vite";
/**
 * Vite plugin that creates a WebSocket relay server for the Lettera debug bridge.
 *
 * - CLI clients connect and send JSON-RPC commands
 * - A single webview client connects and processes commands
 * - The plugin relays messages between CLI clients ↔ webview
 *
 * Only active during `vite dev` (apply: "serve").
 */
export declare function debugBridge(): Plugin;
