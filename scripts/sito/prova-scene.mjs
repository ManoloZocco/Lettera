// Acts out scenes of the demo in a headless Chrome and photographs the end of
// each: `node scripts/sito/prova-scene.mjs <out-dir> [scena...]` (all of them
// without names). Fails on errors in the console of the demo.
import { mkdirSync } from "node:fs";
import { openPage, DEMO_URL } from "./lib.mjs";

const SCENES = ["apertura", "forma", "blocchi", "formule", "diviso", "focus", "tastiere", "atmosfera", "sinonimi", "libro", "ogni-giorno"];
const [out = "prova-scene", ...asked] = process.argv.slice(2);
mkdirSync(out, { recursive: true });

const { browser, page, problems } = await openPage(DEMO_URL);
await page.evaluate(() => {
  window.__messaggi = [];
  window.addEventListener("message", (e) => window.__messaggi.push(e.data));
});
await page.waitForFunction(() => window.__messaggi.some((m) => m?.lettera === "pronta"), null, { timeout: 15000 }).catch(() => {});

let failed = false;
for (const name of asked.length ? asked : SCENES) {
  const before = problems.length;
  await page.evaluate((nome) => window.postMessage({ lettera: "scena", nome }, location.origin), name);
  const done = await page
    .waitForFunction((nome) => window.__messaggi.some((m) => m?.lettera === "fine" && m.nome === nome), name, { timeout: 60000 })
    .then(() => true, () => false);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${name}.png` });
  const errors = problems.slice(before);
  console.log(`${done ? "✓" : "✗"} ${name}${errors.length ? `\n  ${errors.join("\n  ")}` : ""}`);
  if (!done) failed = true;
}
await browser.close();
process.exit(failed ? 1 : 0);
