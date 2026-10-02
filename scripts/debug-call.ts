// scripts/debug-call.ts — invia un metodo JSON-RPC al debug bridge di `tauri dev`.
// Uso: npx tsx scripts/debug-call.ts editor.info
//      npx tsx scripts/debug-call.ts action.call '{"name":"toggleSidebar"}'
import { WebSocket } from "ws";

const port = Number(process.env.LETTERA_DEBUG_PORT ?? 9898);
const [method, rawParams] = process.argv.slice(2);
if (!method) {
  console.error("uso: debug-call <method> ['<json params>']");
  process.exit(2);
}
const params = rawParams ? JSON.parse(rawParams) : undefined;
const ws = new WebSocket(`ws://localhost:${port}`);
const timer = setTimeout(() => {
  console.error("timeout: l'app in tauri dev non ha risposto");
  process.exit(1);
}, 5000);

ws.on("open", () => {
  ws.send(JSON.stringify({ __role: "cli" }));
  setTimeout(() => ws.send(JSON.stringify({ jsonrpc: "2.0", id: 1, method, params })), 200);
});
ws.on("message", (data) => {
  const msg = JSON.parse(data.toString());
  if (msg.id !== 1) return;
  clearTimeout(timer);
  if (msg.error) {
    console.error(msg.error.message ?? JSON.stringify(msg.error));
    process.exit(1);
  }
  console.log(JSON.stringify(msg.result, null, 2));
  ws.close();
  process.exit(0);
});
ws.on("error", (e) => {
  console.error(`connessione fallita: ${e.message}`);
  process.exit(1);
});
