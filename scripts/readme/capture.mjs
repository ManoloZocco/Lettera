// Makes the pictures of README.md (English) and README.it.md (Italian) in
// .github/readme/<lang>/: the opening (the website's first lines above a
// window that writes a letter, an animated WebP) and one still for each
// feature, each in the light and the dark scheme. They come from the demo of
// the website, in its own language (?lang=en for English), framed the way the
// website frames it.
//
//   npx vite build --mode demo     (once, after changing the app or the demo)
//   node scripts/readme/capture.mjs [en|it ...] [hero|<still> ...]
//
// Needs the site tools' playwright-core (`cd scripts/sito && bun install`),
// the system Chrome, img2webp and cwebp (`brew install webp`).
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { preview } from "vite";
import { openDemo } from "../sito/lib.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = path.join(ROOT, ".github/readme");
const SCHEMES = ["light", "dark"];

/** What the opening says, in each language: the website's headline and lead. */
const COPY = {
  en: {
    title: "A text editor for people who&nbsp;write.",
    second: "Nothing in the way.",
    lead: "Let only one thing stay on the page: <mark>your&nbsp;text</mark>.",
  },
  it: {
    title: "Un editor per chi&nbsp;scrive.",
    second: "Senza niente in&nbsp;mezzo.",
    lead: "Lascia che sul foglio resti l'unica cosa che conta: <mark>il tuo&nbsp;testo</mark>.",
  },
};

/** Still name → the demo scene it shows, and the window height that holds it without empty paper. */
const STILLS = {
  format: { scene: "vetrina-scrivere", h: 520 },
  focus: { scene: "vetrina-modalita", h: 600 },
  thesaurus: { scene: "vetrina-thesaurus", h: 800 },
  split: { scene: "vetrina-progetti", h: 720 },
  history: { scene: "vetrina-versioni", h: 640 },
  formulas: { scene: "vetrina-formule", h: 520 },
  ambient: { scene: "vetrina-suoni", h: 800 },
  goals: { scene: "vetrina-statistiche", h: 640 },
};

/**
 * The demo in a window on the website's paper (colours from lettera-sito,
 * assets/style.css), with `hero` the website's first lines above it. The
 * whole stage is enlarged `zoom` times: the screencast records CSS pixels,
 * and a scaled layer is drawn at its final size, so the text stays sharp.
 */
const framePage = ({ lang, w, h, pad, zoom, hero }) => `<!doctype html><html lang="${lang}"><meta charset="utf-8"><style>
  :root { --paper: #f7f2ea; --raised: #fffcf7; --text: #2a2520; --muted: #615a52; --mark: #f3dfa6;
    --shadow: 0 1px 2px rgba(42,37,32,.05), 0 8px 24px rgba(42,37,32,.08), 0 32px 64px rgba(42,37,32,.08); }
  @media (prefers-color-scheme: dark) {
    :root { --paper: #1c1b1a; --raised: #252422; --text: rgba(255,255,245,.92); --muted: #b0aaa2; --mark: #5b4a1c;
      --shadow: 0 1px 2px rgba(0,0,0,.3), 0 12px 32px rgba(0,0,0,.35), 0 40px 80px rgba(0,0,0,.3); }
  }
  @font-face { font-family: Literata; src: url(/fonts/literata/Literata-Variable.woff2) format("woff2"); font-weight: 200 900; }
  html, body { margin: 0; background: var(--paper); color: var(--text); -webkit-font-smoothing: antialiased; }
  .stage { width: max-content; padding: ${pad}; transform: scale(${zoom}); transform-origin: 0 0; }
  header { display: flex; align-items: center; gap: 12px; font: 600 23px/1 Literata, serif; letter-spacing: -0.01em; }
  header img { width: 36px; height: 36px; border-radius: 8px; }
  h1 { margin: 52px 0 0; font: 500 70px/1.02 Literata, serif; letter-spacing: -0.03em; text-wrap: balance; max-width: 15ch; }
  h1 span { display: block; margin-top: 0.3em; font-size: 0.58em; line-height: 1.1; letter-spacing: -0.02em; }
  .lead { margin: 26px 0 44px; font: 400 22px/1.55 Literata, serif; color: var(--muted); }
  mark { background: var(--mark); color: var(--text); padding: 0 0.12em; }
  .window { width: ${w}px; height: ${h}px; border-radius: 12px; overflow: hidden; background: var(--raised); box-shadow: var(--shadow); }
  iframe { display: block; width: 100%; height: 100%; border: 0; }
</style>
<div class="stage">${hero ? `<header><img src="/__readme/icon.png" alt="">Lettera</header>
<h1>${COPY[lang].title} <span>${COPY[lang].second}</span></h1>
<p class="lead">${COPY[lang].lead}</p>` : ""}
<div class="window"><iframe src="/?lang=${lang}"></iframe></div></div>
<script>
  // The fake pointer of the website's story stays out of the pictures.
  const demo = document.querySelector("iframe");
  demo.addEventListener("load", () => {
    const style = demo.contentDocument.createElement("style");
    style.textContent = "[data-demo-ghost] { display: none !important; }";
    demo.contentDocument.head.append(style);
  });
</script></html>`;

/** Opens the framed demo with the page as large as the enlarged stage. */
async function openFrame(base, scheme, { zoom = 1, scale = 1, ...frame }) {
  const opened = await openDemo(`${base}__readme/frame`, {
    frame: "iframe",
    colorScheme: scheme,
    locale: frame.lang === "en" ? "en-US" : "it-IT",
    width: 2000,
    height: 2000,
    scale,
    waitUntil: "load",
    before: async (page) => {
      await page.route("**/__readme/frame", (r) => r.fulfill({ contentType: "text/html", body: framePage({ ...frame, zoom }) }));
      await page.route("**/__readme/icon.png", (r) => r.fulfill({ path: path.join(ROOT, "src-tauri/icons/icon.png") }));
    },
  });
  const { page } = opened;
  // fonts.ready does not wait for a face nothing has asked for yet: ask first,
  // or the stage is measured with the fallback serif and comes out shorter.
  await page.evaluate(() => Promise.all(["500 70px Literata", "600 23px Literata", "400 22px Literata"].map((f) => document.fonts.load(f))));
  const [w, h] = await page.evaluate(() => [document.querySelector(".stage").offsetWidth, document.querySelector(".stage").offsetHeight]);
  await page.setViewportSize({ width: Math.ceil(w * zoom), height: Math.ceil(h * zoom) });
  return opened;
}

const pngSize = (png) => ({ width: png.readUInt32BE(16), height: png.readUInt32BE(20) });

/**
 * The opening: the website's first lines, and below them the window typing the
 * letter of the website's opening scene, recorded frame by frame.
 */
async function hero(base, lang, scheme, dir) {
  const { browser, page, play, problems } = await openFrame(base, scheme,
    { lang, w: 888, h: 340, pad: "36px 56px 48px", zoom: 1.6, hero: true });
  // Once off camera, so the recording starts on the blank letter rather than on the start screen.
  if (!(await play("apertura"))) throw new Error("La scena apertura non è finita");
  const client = await page.context().newCDPSession(page);
  // Headless Chrome's screencast leaves out a strip at the foot of the page
  // (its simulated window frame, 87 pixels here): one frame measures it, and
  // the page grows by as much.
  const { width, height } = page.viewportSize();
  const probe = new Promise((resolve) => client.once("Page.screencastFrame", ({ data, sessionId }) => {
    client.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    resolve(pngSize(Buffer.from(data, "base64")).height);
  }));
  await client.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  const missing = height - (await probe);
  await client.send("Page.stopScreencast");
  if (missing > 0) await page.setViewportSize({ width, height: height + missing });
  await page.waitForTimeout(300);

  const frames = [];
  client.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    frames.push({ png: Buffer.from(data, "base64"), t: metadata.timestamp });
    client.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });
  await client.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  await page.waitForTimeout(300);
  // The scene first opens the letter again, blank: the film starts on its empty page.
  const emptied = page
    .waitForFunction(() => document.querySelector("iframe").contentDocument.querySelector(".ProseMirror .is-editor-empty"), null, { polling: "raf", timeout: 10000 })
    .then(() => Date.now() / 1000);
  if (!(await play("apertura"))) throw new Error("La scena apertura non è finita");
  const start = await emptied;
  await page.waitForTimeout(1200);
  await client.send("Page.stopScreencast");
  await browser.close();
  frames.splice(0, Math.max(0, frames.findIndex((f) => f.t >= start)));
  const shot = pngSize(frames[0].png);
  if (shot.width !== width || shot.height !== height) {
    throw new Error(`Fotogrammi di ${shot.width}×${shot.height} invece di ${width}×${height}: lo screencast taglia la pagina`);
  }
  if (problems.length) throw new Error(problems.join("\n"));

  const tmp = mkdtempSync(path.join(tmpdir(), "lettera-readme-"));
  const args = ["-loop", "0", "-lossy", "-q", "72", "-m", "4", "-mixed"];
  frames.forEach((f, i) => {
    const file = path.join(tmp, `${String(i).padStart(4, "0")}.png`);
    writeFileSync(file, f.png);
    const next = frames[i + 1];
    // A beat on the blank page, the frame times as recorded, and the letter held at the end.
    const ms = i === 0 ? 700 : next ? Math.max(20, Math.round((next.t - f.t) * 1000)) : 3500;
    args.push("-d", String(ms), file);
  });
  const webp = path.join(dir, `hero-${scheme}.webp`);
  execFileSync("img2webp", [...args, "-o", webp]);
  rmSync(tmp, { recursive: true });
  console.log(`  ✓ ${path.relative(ROOT, webp)} (${frames.length} fotogrammi)`);
}

async function still(base, lang, scheme, dir, name) {
  const { browser, page, play, problems } = await openFrame(base, scheme, { lang, w: 1280, h: STILLS[name].h, pad: "48px", scale: 2 });
  if (!(await play(STILLS[name].scene))) throw new Error(`La scena ${STILLS[name].scene} non è finita`);
  await page.waitForTimeout(500);
  const tmp = mkdtempSync(path.join(tmpdir(), "lettera-readme-"));
  const png = path.join(tmp, `${name}.png`);
  await page.screenshot({ path: png });
  await browser.close();
  if (problems.length) throw new Error(problems.join("\n"));
  const webp = path.join(dir, `${name}-${scheme}.webp`);
  execFileSync("cwebp", ["-quiet", "-q", "84", "-m", "6", "-sharp_yuv", "-resize", "1760", "0", png, "-o", webp]);
  rmSync(tmp, { recursive: true });
  console.log(`  ✓ ${path.relative(ROOT, webp)}`);
}

// Languages and pictures, in any order; none of either means all of them.
const args = process.argv.slice(2);
const langs = args.filter((a) => a in COPY);
const pictures = args.filter((a) => !(a in COPY));
const wants = (what) => pictures.length === 0 || pictures.includes(what);

if (!existsSync(path.join(ROOT, "dist-prova/index.html"))) throw new Error("Manca dist-prova: npx vite build --mode demo");
const server = await preview({ root: ROOT, mode: "demo", preview: { port: 0, open: false }, logLevel: "silent" });
const base = server.resolvedUrls.local[0];
try {
  for (const lang of langs.length ? langs : Object.keys(COPY)) {
    const dir = path.join(OUT, lang);
    mkdirSync(dir, { recursive: true });
    for (const scheme of SCHEMES) {
      if (wants("hero")) await hero(base, lang, scheme, dir);
      for (const name of Object.keys(STILLS).filter(wants)) await still(base, lang, scheme, dir, name);
    }
  }
} finally {
  await server.close();
}
