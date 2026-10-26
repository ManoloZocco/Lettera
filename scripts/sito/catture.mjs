// Photographs the demo for the website, in the light and the dark scheme:
// `node scripts/sito/catture.mjs <site docs dir> [shot...]`. Each shot acts
// out a scene at the window's own size and saves a JPEG in assets/img/.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { openPage } from "./lib.mjs";

const PROVA = process.env.PROVA_URL ?? "http://localhost:1440/prova/";
const [docs = "../lettera-releases/docs", ...asked] = process.argv.slice(2);

/** name → the scene it shows, at the size it is taken and, if smaller, kept. */
const VETRINE = ["scrivere", "tabelle", "formule", "modalita", "suoni", "thesaurus", "statistiche", "progetti", "compila", "versioni", "aspetto", "palette", "codice"];
const SHOTS = {
  "prova": { scene: "apertura", width: 920, height: 660 },
  ...Object.fromEntries(VETRINE.map((v) => [`funzioni/${v}`, { scene: `vetrina-${v}`, width: 1280, height: 800, keep: 1600 }])),
};

for (const [name, shot] of Object.entries(SHOTS).filter(([n]) => !asked.length || asked.includes(n))) {
  for (const [scheme, suffix] of [["light", "chiaro"], ["dark", "scuro"]]) {
    const { browser, page } = await openPage(PROVA, { width: shot.width, height: shot.height, scale: 2, colorScheme: scheme, waitUntil: "load" });
    await page.evaluate(() => {
      window.__fine = [];
      window.addEventListener("message", (e) => e.data?.lettera === "fine" && window.__fine.push(e.data.nome));
    });
    await page.waitForTimeout(1500);
    await page.evaluate((nome) => window.postMessage({ lettera: "scena", nome }, location.origin), shot.scene);
    await page.waitForFunction((nome) => window.__fine.includes(nome), shot.scene, { timeout: 60000 });
    // The fake pointer has done its job: it stays out of the picture.
    await page.evaluate(() => document.querySelector("[data-demo-ghost]")?.remove());
    await page.waitForTimeout(400);
    const png = path.join(docs, "assets/img", `${name}-${suffix}.png`);
    execFileSync("mkdir", ["-p", path.dirname(png)]);
    await page.screenshot({ path: png });
    await browser.close();
    const resize = shot.keep ? ["-Z", String(shot.keep)] : [];
    execFileSync("sips", [...resize, "-s", "format", "jpeg", "-s", "formatOptions", "80", png, "--out", png.replace(/\.png$/, ".jpg")], { stdio: "ignore" });
    execFileSync("rm", [png]);
    console.log(`✓ ${name}-${suffix}.jpg`);
  }
}
