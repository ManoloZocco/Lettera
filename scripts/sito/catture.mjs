// Photographs the demo for the website, in the light and the dark scheme:
// `node scripts/sito/catture.mjs <site docs dir> [shot...]`. Each shot acts
// out a scene at the window's own size and saves a JPEG in assets/img/.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { openDemo } from "./lib.mjs";

// The built demo, served with the site: in the dev server KaTeX's fonts do not load.
const PROVA = process.env.PROVA_URL ?? "http://localhost:1440/prova/";
const [docs = "../lettera-sito/docs", ...asked] = process.argv.slice(2);

/** name → the scene it shows, at the size it is taken and, if smaller, kept. */
const catalogo = JSON.parse(readFileSync(new URL("./catalogo.json", import.meta.url), "utf8"));
const SHOTS = {
  "prova": { scene: "apertura", width: 920, height: 660 },
  // The window as it opens on a phone: narrower, so it shrinks less.
  "prova-stretta": { scene: "apertura", width: 480, height: 520 },
  ...Object.fromEntries(
    catalogo.gruppi.map((g) => [`funzioni/${g.foto}`, { scene: `vetrina-${g.foto}`, width: 1280, height: 800, keep: 1600 }]),
  ),
};

for (const [name, shot] of Object.entries(SHOTS).filter(([n]) => !asked.length || asked.includes(n))) {
  for (const [scheme, suffix] of [["light", "chiaro"], ["dark", "scuro"]]) {
    const { browser, page, play } = await openDemo(PROVA, { width: shot.width, height: shot.height, scale: 2, colorScheme: scheme, waitUntil: "load" });
    if (!(await play(shot.scene))) throw new Error(`La scena ${shot.scene} non è finita`);
    // The fake pointer and the keys on screen have done their job: they stay out of the picture.
    await page.evaluate(() => document.querySelectorAll("[data-demo-ghost]").forEach((el) => el.remove()));
    await page.waitForTimeout(400);
    const png = path.join(docs, "assets/img", `${name}-${suffix}.png`);
    mkdirSync(path.dirname(png), { recursive: true });
    await page.screenshot({ path: png });
    await browser.close();
    const resize = shot.keep ? ["-Z", String(shot.keep)] : [];
    execFileSync("sips", [...resize, "-s", "format", "jpeg", "-s", "formatOptions", "80", png, "--out", png.replace(/\.png$/, ".jpg")], { stdio: "ignore" });
    rmSync(png);
    console.log(`✓ ${name}-${suffix}.jpg`);
  }
}
