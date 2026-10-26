// Checks the website page with the demo inside: served locally (PAGINA_URL,
// e.g. `python3 -m http.server --directory ../lettera-releases/docs 1440`),
// it scrolls through the chapters and checks that the window plays each one,
// that a jump from the header plays at most one scene and leaves the page
// where it landed, that nothing errs, and that no width overflows.
// Screenshots go to <out-dir>.
import { mkdirSync } from "node:fs";
import { openPage } from "./lib.mjs";

const url = process.env.PAGINA_URL ?? "http://localhost:1440/";
const out = process.argv[2] ?? "prova-pagina";
mkdirSync(out, { recursive: true });
let failed = false;
const fail = (why) => {
  failed = true;
  console.log(`✗ ${why}`);
};

for (const [name, size] of [["computer", { width: 1440, height: 900 }], ["telefono", { width: 390, height: 844 }]]) {
  const { browser, page, problems } = await openPage(url, { ...size, scale: 1, waitUntil: "load" });
  await page.waitForSelector(".finestra-cornice.viva", { timeout: 30000 }).catch(() => fail(`${name}: la prova non dice «pronta»`));
  const sent = [];
  await page.evaluate(() => {
    const frame = document.querySelector(".finestra iframe");
    window.__mandati = [];
    frame.contentWindow.addEventListener("message", (e) => window.__mandati.push(e.data?.nome ?? e.data?.lettera));
  });
  const scenes = await page.$$eval(".capitolo[data-scena]", (els) => els.map((e) => e.dataset.scena));
  for (const scene of scenes) {
    await page.$eval(`.capitolo[data-scena="${scene}"]`, (el) => el.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(scene === "apertura" ? 600 : 1800);
    const active = await page.$eval(".capitolo.attivo", (el) => el.dataset.scena).catch(() => null);
    if (active !== scene) fail(`${name}: a metà schermo c'è «${scene}», attivo «${active}»`);
    if (["apertura", "formule", "focus", "atmosfera"].includes(scene)) await page.screenshot({ path: `${out}/${name}-${scene}.png` });
  }
  sent.push(...(await page.evaluate(() => window.__mandati)));

  // A reader jumping from the header crosses every chapter at once: only the
  // last scene may play, and nothing in the window may pull the page back.
  await page.evaluate(() => {
    scrollTo({ top: 0, behavior: "instant" });
    window.__fini = [];
    addEventListener("message", (e) => e.data?.lettera === "fine" && window.__fini.push(e.data.nome));
  });
  await page.waitForTimeout(2500);
  await page.$eval('a[href="#funzioni"]', (link) => link.click());
  await page.waitForTimeout(2500);
  const landed = await page.evaluate(() => scrollY);
  await page.waitForTimeout(8000);
  const after = await page.evaluate(() => scrollY);
  if (Math.abs(after - landed) > 4) fail(`${name}: dopo il salto la pagina si è spostata da ${landed} a ${after}`);
  const finished = await page.evaluate(() => window.__fini);
  if (finished.length > 1) fail(`${name}: dopo il salto sono finite ${finished.length} scene: ${finished.join(", ")}`);
  const missing = scenes.filter((s) => s !== "apertura" && !sent.includes(s));
  if (missing.length) fail(`${name}: la finestra non ha ricevuto ${missing.join(", ")}`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 0) fail(`${name}: la pagina scorre in orizzontale di ${overflow}px`);
  // The demo is the app in a browser: these two are the app noticing there is
  // no Tauri window and no sync service, and going on without them.
  const known = [/Failed to get window label/, /\[Sync\] refreshStatus failed/];
  const errors = problems.filter((p) => !known.some((k) => k.test(p)));
  if (errors.length) fail(`${name}: errori\n  ${errors.join("\n  ")}`);
  await browser.close();
  console.log(`${name}: ${scenes.length} capitoli, scene ricevute: ${sent.filter((s) => scenes.includes(s)).join(", ")}`);
}
process.exit(failed ? 1 : 0);
