import type { Plugin } from "vite";
import { WebSocketServer, WebSocket } from "ws";

const DEFAULT_PORT = 9898;

/**
 * Vite plugin that creates a WebSocket relay server for the Lettera debug bridge.
 *
 * - CLI clients connect and send JSON-RPC commands
 * - A single webview client connects and processes commands
 * - The plugin relays messages between CLI clients ↔ webview
 *
 * Only active during `vite dev` (apply: "serve").
 */
export function debugBridge(): Plugin {
  let wss: WebSocketServer | null = null;
  let webviewSocket: WebSocket | null = null;
  const cliSockets = new Set<WebSocket>();

  return {
    name: "lettera-debug-bridge",
    apply: "serve", // dev only

    configureServer() {
      const port = parseInt(
        process.env.LETTERA_DEBUG_PORT ?? String(DEFAULT_PORT),
        10,
      );
      wss = new WebSocketServer({ port });

      wss.on("connection", (ws) => {
        let role: "webview" | "cli" | "pending" = "pending";

        ws.on("message", (data) => {
          const msg = data.toString();

          // Handle role identification on first message
          if (role === "pending") {
            try {
              const parsed = JSON.parse(msg);
              if (parsed.__role === "webview") {
                role = "webview";
                webviewSocket = ws;
                console.log("[debug-bridge] Webview identified and connected");
                return;
              }
            } catch {
              // Not valid JSON — treat as CLI
            }
            role = "cli";
            cliSockets.add(ws);
            console.log(
              `[debug-bridge] CLI client connected (${cliSockets.size} total)`,
            );
          }

          if (role === "webview") {
            // Relay responses/notifications from webview → all CLI clients
            for (const cli of cliSockets) {
              if (cli.readyState === WebSocket.OPEN) {
                cli.send(msg);
              }
            }
          } else {
            // Relay commands from CLI → webview
            if (
              webviewSocket &&
              webviewSocket.readyState === WebSocket.OPEN
            ) {
              webviewSocket.send(msg);
            } else {
              // No webview connected — return error
              try {
                const parsed = JSON.parse(msg);
                ws.send(
                  JSON.stringify({
                    jsonrpc: "2.0",
                    id: parsed.id ?? null,
                    error: {
                      code: -32000,
                      message: "Lettera webview not connected",
                    },
                  }),
                );
              } catch {
                // Not valid JSON, ignore
              }
            }
          }
        });

        ws.on("close", () => {
          if (role === "webview") {
            webviewSocket = null;
            console.log("[debug-bridge] Webview disconnected");
          } else if (role === "cli") {
            cliSockets.delete(ws);
            console.log(
              `[debug-bridge] CLI client disconnected (${cliSockets.size} total)`,
            );
          }
        });
      });

      wss.on("listening", () => {
        console.log(
          `[debug-bridge] WebSocket server listening on ws://localhost:${port}`,
        );
      });

      wss.on("error", (err) => {
        console.error("[debug-bridge] WebSocket server error:", err.message);
      });
    },

    buildEnd() {
      if (wss) {
        wss.close();
        wss = null;
      }
    },
  };
}
