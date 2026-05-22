import { WebSocket } from "ws";

const PORT = 9898;
const ws = new WebSocket(`ws://localhost:${PORT}`);

let reloadSent = false;

ws.on("open", () => {
  console.log(`\n\x1b[36mConnected to Lettera Debug Bridge on port ${PORT}...\x1b[0m`);
  ws.send(JSON.stringify({ __role: "cli" }));
  
  // Wait a moment for registration then send reload
  setTimeout(() => {
    console.log("\x1b[33mSending window.reload command to Lettera webview...\x1b[0m");
    ws.send(JSON.stringify({
      jsonrpc: "2.0",
      id: "reload-cmd",
      method: "window.reload"
    }));
    reloadSent = true;
  }, 500);
});

ws.on("message", (data) => {
  try {
    const payload = JSON.parse(data.toString());
    
    if (payload.method === "perf.report" && reloadSent) {
      const metrics = payload.params as Array<{ name: string; startTime: number; duration: number }>;
      printReport(metrics);
      ws.close();
      process.exit(0);
    }
  } catch (e) {
    // Ignore invalid JSON
  }
});

ws.on("close", () => {
  console.log("\x1b[31mConnection to debug bridge closed.\x1b[0m\n");
});

ws.on("error", (err) => {
  console.error("\x1b[31mWebSocket error:\x1b[0m", err.message);
  process.exit(1);
});

// Set a timeout of 15 seconds in case it hangs
setTimeout(() => {
  console.log("\x1b[31mProfiling timed out after 15 seconds.\x1b[0m");
  ws.close();
  process.exit(1);
}, 15000);

function printReport(metrics: Array<{ name: string; startTime: number; duration: number }>) {
  console.log("\n\x1b[1m\x1b[32m=== LETTERA STARTUP BENCHMARK ===\x1b[0m");
  console.log(`Captured at: ${new Date().toLocaleTimeString()}\n`);
  
  const sorted = [...metrics].sort((a, b) => a.startTime - b.startTime);
  
  console.log(
    " " +
    "Phase / Measurement".padEnd(32) + 
    "Start Time".padStart(15) + 
    "Duration".padStart(15) + 
    "   Timeline"
  );
  console.log("-".repeat(85));

  const maxEnd = Math.max(...sorted.map(m => m.startTime + m.duration), 1);

  for (const m of sorted) {
    const startStr = `${m.startTime.toFixed(1)} ms`;
    const durStr = `${m.duration.toFixed(1)} ms`;
    
    // Create timeline ascii bar
    const barWidth = 20;
    const startIdx = Math.round((m.startTime / maxEnd) * barWidth);
    const durWidth = Math.max(1, Math.round((m.duration / maxEnd) * barWidth));
    
    let bar = " ".repeat(startIdx) + "=".repeat(durWidth);
    if (bar.length < barWidth) {
      bar = bar.padEnd(barWidth);
    } else if (bar.length > barWidth) {
      bar = bar.substring(0, barWidth);
    }
    
    console.log(
      ` \x1b[35m${m.name.padEnd(32)}\x1b[0m` + 
      `${startStr.padStart(15)}` + 
      `\x1b[33m${durStr.padStart(15)}\x1b[0m` + 
      `   [${bar}]`
    );
  }
  console.log("-".repeat(85));
  
  const totalInteractive = sorted.find(m => m.name === "lettera:editor-load-duration");
  if (totalInteractive) {
    console.log(`\x1b[1mTOTAL TIME TO INTERACTIVE:\x1b[0m \x1b[1m\x1b[32m${totalInteractive.duration.toFixed(1)} ms\x1b[0m\n`);
  }
}
