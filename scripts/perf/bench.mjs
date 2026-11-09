// Performance bench of the production build, in headless Chrome.
//
//   npx vite build && npx vite preview --port 1441 --strictPort &
//   LETTERA_URL=http://localhost:1441/ NODE_PATH=<playwright> node scripts/perf/bench.mjs out.json
//
// Every run starts from a fresh browser context (cold cache) and measures:
//  - startup: JS loaded before the start screen, the app-mount mark, script
//    time and JS heap once the page is idle;
//  - new document: time from the click on "Nuovo documento" to the editor;
//  - typing: per-keystroke latency (keydown → the frame after it) in a long
//    document with headings, lists, a table and code blocks.
// CPU throttling (BENCH_CPU, default 4×) stands in for a slower Mac and makes
// differences easier to see. Playwright is not a project dependency: see
// scripts/editor-stress/run.mjs for how to point NODE_PATH at a copy.

import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const url = process.env.LETTERA_URL ?? "http://localhost:1441/";
const runs = Number(process.env.BENCH_RUNS ?? 5);
const cpu = Number(process.env.BENCH_CPU ?? 4);
const keystrokes = Number(process.env.BENCH_KEYS ?? 120);
const out = process.argv[2];

/** A long document: ~25k words, with every block the editor highlights or nests. */
function longDocumentHtml() {
  const parts = [];
  for (let s = 1; s <= 60; s++) {
    parts.push(`<h2>Sezione ${s}</h2>`);
    for (let p = 0; p < 6; p++) {
      parts.push(
        `<p>Paragrafo ${p} della sezione ${s}: <strong>grassetto</strong>, <em>corsivo</em>, <code>codice</code> e un <a href="https://example.com">collegamento</a>. ` +
          "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. ".repeat(4) +
          "</p>",
      );
    }
    parts.push("<ul><li><p>uno</p><ul><li><p>annidato</p></li></ul></li><li><p>due</p></li></ul>");
    if (s % 10 === 0) {
      parts.push(
        '<pre><code class="language-javascript">function somma(a, b) {\n  return a + b; // commento\n}\nconst x = somma(1, 2);</code></pre>',
        '<pre><code class="language-python">def somma(a, b):\n    return a + b\n</code></pre>',
        "<table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table>",
      );
    }
  }
  return parts.join("\n");
}

const pct = (xs, q) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};
const median = (xs) => pct(xs, 0.5);

async function oneRun(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const cdp = await context.newCDPSession(page);
  await cdp.send("Performance.enable");
  if (cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });

  await page.goto(url, { waitUntil: "load" });
  await page.waitForFunction(() => performance.getEntriesByName("lettera:app-mount-end").length > 0);
  const startup = await page.evaluate(() => {
    const mount = performance.getEntriesByName("lettera:app-mount-end")[0].startTime;
    const fcp = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? null;
    const scripts = performance
      .getEntriesByType("resource")
      .filter((r) => r.name.endsWith(".js") && r.responseEnd <= mount);
    const css = performance.getEntriesByType("resource").filter((r) => r.name.endsWith(".css"));
    return {
      appMountMs: mount,
      fcpMs: fcp,
      jsBeforeMountKB: scripts.reduce((n, r) => n + r.decodedBodySize, 0) / 1024,
      jsFilesBeforeMount: scripts.length,
      cssKB: css.reduce((n, r) => n + r.decodedBodySize, 0) / 1024,
    };
  });

  // Welcome flow, then the start screen once the page has settled.
  await page.getByText("Salta", { exact: true }).click();
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);
  const idle = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
  const jsLoadedIdleKB = await page.evaluate(
    () => performance.getEntriesByType("resource").filter((r) => r.name.endsWith(".js")).reduce((n, r) => n + r.decodedBodySize, 0) / 1024,
  );

  const t0 = Date.now();
  await page.getByText("Nuovo documento", { exact: true }).click();
  await page.locator(".ProseMirror").waitFor();
  const newDocMs = Date.now() - t0;

  // Paste the long document, wait for the code blocks to be highlighted.
  const editor = page.locator(".ProseMirror");
  await editor.click();
  await page.evaluate((html) => {
    const dt = new DataTransfer();
    dt.setData("text/html", html);
    dt.setData("text/plain", "x");
    document.querySelector(".ProseMirror").dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
  }, longDocumentHtml());
  await page.waitForFunction(() => document.querySelectorAll(".ProseMirror h2").length >= 60, null, { timeout: 60000 });
  const highlighted = await page
    .waitForFunction(() => document.querySelectorAll(".ProseMirror pre .hljs-keyword").length > 0, null, { timeout: 15000 })
    .then(() => true, () => false);
  await page.waitForTimeout(1500);

  // Type in the middle of the document.
  await page.evaluate(() => {
    const target = document.querySelectorAll(".ProseMirror p")[180];
    target.scrollIntoView({ block: "center" });
    const range = document.createRange();
    range.selectNodeContents(target);
    range.collapse(false);
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    window.__lat = [];
    window.__longTasks = 0;
    new PerformanceObserver((l) => (window.__longTasks += l.getEntries().length)).observe({ type: "longtask" });
    document.addEventListener(
      "keydown",
      (e) => {
        const start = e.timeStamp;
        requestAnimationFrame(() => {
          const ch = new MessageChannel();
          ch.port1.onmessage = () => window.__lat.push(performance.now() - start);
          ch.port2.postMessage(0);
        });
      },
      { capture: true },
    );
  });
  const text = " La volpe veloce salta sopra il cane pigro.";
  for (let i = 0; i < keystrokes; i++) {
    await page.keyboard.type(text[i % text.length]);
    await page.waitForTimeout(40);
  }
  await page.waitForTimeout(500);
  const typing = await page.evaluate(() => ({ lat: window.__lat, longTasks: window.__longTasks }));
  const after = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));

  await context.close();
  return {
    ...startup,
    jsLoadedIdleKB,
    scriptIdleMs: idle.ScriptDuration * 1000,
    heapIdleMB: idle.JSHeapUsedSize / 2 ** 20,
    newDocMs,
    highlighted,
    typingP50: median(typing.lat),
    typingP95: pct(typing.lat, 0.95),
    typingMax: Math.max(...typing.lat),
    typingLongTasks: typing.longTasks,
    heapAfterTypingMB: after.JSHeapUsedSize / 2 ** 20,
    domNodes: after.Nodes,
    errors,
  };
}

const browser = await chromium.launch();
const all = [];
for (let i = 0; i < runs; i++) {
  const r = await oneRun(browser);
  all.push(r);
  process.stderr.write(`run ${i + 1}/${runs}: mount ${r.appMountMs.toFixed(0)} ms, typing p50 ${r.typingP50.toFixed(1)} ms\n`);
}
await browser.close();

const keys = Object.keys(all[0]).filter((k) => typeof all[0][k] === "number");
const summary = Object.fromEntries(keys.map((k) => [k, median(all.map((r) => r[k]))]));
summary.highlighted = all.every((r) => r.highlighted);
summary.errors = [...new Set(all.flatMap((r) => r.errors))];
console.log(JSON.stringify({ url, cpu, runs, summary }, null, 2));
if (out) writeFileSync(out, JSON.stringify({ url, cpu, runs, summary, all }, null, 2));
