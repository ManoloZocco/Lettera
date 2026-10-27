// Checks the website page with the demo inside: served locally (PAGINA_URL,
// e.g. `npx vite preview --outDir ../lettera-releases/docs --port 1440`), in
// Chrome, Safari and on an iPhone, it scrolls through the chapters and checks
// that the window plays each one, that a jump from the header plays at most
// one scene and leaves the page where it landed, that on a phone Lettera can
// be read and «Prova tu» hands it over, that nothing errs, and that no width
// overflows. Screenshots go to <out-dir>.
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

const RUNS = [
  ["computer", { width: 1440, height: 900 }],
  ["telefono", { width: 390, height: 844 }],
  ["safari", { device: "Desktop Safari" }],
  ["iphone", { device: "iPhone 15" }],
  ["iphone-orizzontale", { device: "iPhone 15 landscape" }],
];
// SOLO=iphone,telefono runs only those.
const only = process.env.SOLO?.split(",");
for (const [name, size] of RUNS.filter(([name]) => !only || only.includes(name))) {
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

  // On a phone Lettera lays itself out in a narrow window: shrunk less, it
  // can be read. On its side the phone has room for the computer's window
  // but little height: either way the window takes the whole width, and
  // leaves the chapters their share of the screen. The widths are the page's.
  const { width } = page.viewportSize();
  const phone = width < 900;
  const narrow = width < 632;
  const frame = await page.$eval(".finestra-cornice", (c) => {
    const virtual = Number(c.querySelector("iframe").width);
    const box = c.getBoundingClientRect();
    return { virtual, scale: c.clientWidth / virtual, share: box.height / innerHeight, fill: box.width / c.parentElement.clientWidth };
  });
  if (narrow !== (frame.virtual === 480)) fail(`${name}: Lettera è larga ${frame.virtual} punti`);
  if (frame.scale < 0.7) fail(`${name}: Lettera è ridotta al ${Math.round(frame.scale * 100)}%`);
  if (frame.fill < 0.9) fail(`${name}: la finestra occupa solo il ${Math.round(frame.fill * 100)}% della larghezza`);
  if (phone && frame.share > 0.61) fail(`${name}: la finestra occupa il ${Math.round(frame.share * 100)}% dello schermo`);

  // Where the window does not take the mouse, «Prova tu» opens it over the
  // whole screen: a touch takes it, the keyboard writes in it, and «Torna al
  // racconto» puts the page back where it was.
  const tryIt = page.locator("#prova-tu");
  const offered = await tryIt.isVisible();
  if (phone !== offered) fail(`${name}: «Prova tu» ${phone ? "manca" : "c'è anche col mouse"}`);
  if (offered) {
    const touch = (target) => (size.device ? target.tap() : target.click());
    const opened = (yes) => page.waitForFunction((y) => document.documentElement.classList.contains("finestra-intera") === y, yes);
    const before = await page.evaluate(() => scrollY);
    await touch(tryIt);
    await opened(true);
    const open = await page.evaluate(() => {
      const box = document.querySelector(".finestra-cornice").getBoundingClientRect();
      return {
        covers: box.width >= innerWidth - 40 && box.height >= innerHeight * 0.75,
        focus: document.activeElement?.id,
        inert: Boolean(document.querySelector("#funzioni")?.closest("[inert]")),
      };
    });
    if (!open.covers) fail(`${name}: «Prova tu» non apre la finestra a tutto schermo`);
    if (open.focus !== "torna") fail(`${name}: aperta la finestra, il fuoco è su «${open.focus}» invece che su «Torna al racconto»`);
    if (!open.inert) fail(`${name}: con la finestra aperta, la pagina dietro resta raggiungibile`);
    const editor = page.frameLocator(".finestra iframe").locator(".ProseMirror");
    await touch(editor.locator("p").last());
    await page
      .waitForFunction(() => document.getElementById("stato-finestra").textContent.startsWith("Tocca a te"), null, { timeout: 3000 })
      .catch(() => fail(`${name}: il tocco non dà la finestra al visitatore`));
    await page.keyboard.type(" Scritto dal telefono.");
    if (!(await editor.innerText()).includes("Scritto dal telefono.")) fail(`${name}: nella finestra a tutto schermo non si scrive`);
    await page.screenshot({ path: `${out}/${name}-prova-tu.png` });
    await touch(page.locator("#torna"));
    await opened(false);
    const closed = await page.evaluate(() => ({
      y: scrollY,
      focus: document.activeElement?.id,
      inert: Boolean(document.querySelector("[inert]")),
      fixed: getComputedStyle(document.querySelector(".finestra")).position === "fixed",
    }));
    if (closed.fixed || closed.inert) fail(`${name}: «Torna al racconto» non chiude la finestra`);
    if (Math.abs(closed.y - before) > 4) fail(`${name}: tornando al racconto la pagina è passata da ${before} a ${closed.y}`);
    if (closed.focus !== "prova-tu") fail(`${name}: chiusa la finestra, il fuoco è su «${closed.focus}» invece che su «Prova tu»`);
  }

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
  const overflow = await page.evaluate(() => {
    const by = document.documentElement.scrollWidth - innerWidth;
    const wide = by > 0 && [...document.querySelectorAll("body *")].find((el) => el.getBoundingClientRect().right > innerWidth + 1);
    return { by, wide: wide && `${wide.tagName.toLowerCase()}.${wide.className}` };
  });
  if (overflow.by > 0) fail(`${name}: la pagina scorre in orizzontale di ${overflow.by}px (${overflow.wide || "?"})`);
  // The demo is the app in a browser: this is the app noticing there is no
  // Tauri window, and going on without it. In WebKit, Playwright's camera
  // puts a stylesheet of its own into the page, which the page's CSP refuses;
  // Chrome would still catch a refusal of the page's own.
  const known = [/Failed to get window label/];
  if (browser.browserType().name() === "webkit") known.push(/Refused to apply a stylesheet/);
  const errors = problems.filter((p) => !known.some((k) => k.test(p)));
  if (errors.length) fail(`${name}: errori\n  ${errors.join("\n  ")}`);
  await browser.close();
  console.log(`${name}: ${scenes.length} capitoli, scene ricevute: ${sent.filter((s) => scenes.includes(s)).join(", ")}`);
}
process.exit(failed ? 1 : 0);
