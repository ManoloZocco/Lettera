// Acts out scenes of the demo in a headless Chrome and photographs the end of
// each: `node scripts/sito/prova-scene.mjs <out-dir> [scena...]` (all of them
// without names). Fails on errors in the console of the demo. MISURA=480x520
// acts them out in the window the page gives Lettera on a phone.
import { mkdirSync } from "node:fs";
import { openDemo } from "./lib.mjs";

const SCENES = ["apertura", "forma", "blocchi", "formule", "diviso", "focus", "tastiere", "atmosfera", "sinonimi", "libro", "ogni-giorno"];
const [out = "prova-scene", ...asked] = process.argv.slice(2);
mkdirSync(out, { recursive: true });

const [width, height] = (process.env.MISURA ?? "1280x800").split("x").map(Number);
const { browser, page, problems, play } = await openDemo(undefined, { width, height });

let failed = false;
for (const name of asked.length ? asked : SCENES) {
  const before = problems.length;
  const done = await play(name);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${name}.png` });
  const errors = problems.slice(before);
  console.log(`${done ? "✓" : "✗"} ${name}${errors.length ? `\n  ${errors.join("\n  ")}` : ""}`);
  if (!done) failed = true;
}
await browser.close();
process.exit(failed ? 1 : 0);
