// Shared by the site tools: the demo build of Lettera in a headless system
// Chrome, which never takes the focus away from whoever is using the Mac.
// Safari and the iPhone run in Playwright's WebKit (`npx playwright-core
// install webkit`, once).
import { chromium, devices, webkit } from "playwright-core";

/** Where the demo is served: `npx vite --mode demo` or the built dist-prova/. */
export const DEMO_URL = process.env.PROVA_URL ?? "http://localhost:1438/";

/**
 * Opens `url` at the given size, or as `device` (a Playwright device name,
 * such as "Desktop Safari" or "iPhone 15") in that device's browser. Console
 * errors and page errors are collected in `problems`, so a script can fail
 * on them.
 */
export async function openPage(
  url = DEMO_URL,
  { width = 1280, height = 800, scale = 2, colorScheme = "light", waitUntil = "networkidle", init, device } = {},
) {
  const inWebKit = devices[device]?.defaultBrowserType === "webkit";
  const browser = inWebKit ? await webkit.launch() : await chromium.launch({ channel: "chrome", headless: true });
  const screen = device ? devices[device] : { viewport: { width, height }, deviceScaleFactor: scale };
  const page = await browser.newPage({ ...screen, colorScheme, locale: "it-IT" });
  if (init) await page.addInitScript(init);
  const problems = [];
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`console: ${m.text()} (${m.location().url})`);
  });
  await page.goto(url, { waitUntil });
  return { browser, page, problems };
}

/**
 * Opens the demo itself (`url`, by default DEMO_URL) and waits until it says
 * «pronta». `play(nome)` asks for a scene, as the page does, and tells
 * whether it reached its end.
 */
export async function openDemo(url = DEMO_URL, options = {}) {
  const opened = await openPage(url, {
    ...options,
    // Before the demo's own scripts: «pronta» comes as soon as it has drawn.
    init: () => {
      window.__messaggi = [];
      window.addEventListener("message", (e) => window.__messaggi.push(e.data));
    },
  });
  const { page } = opened;
  await page.waitForFunction(() => window.__messaggi.some((m) => m?.lettera === "pronta"), null, { timeout: 30000 });
  const play = async (nome, timeout = 60000) => {
    await page.evaluate((n) => window.postMessage({ lettera: "scena", nome: n }, location.origin), nome);
    const ended = (n) => window.__messaggi.some((m) => m?.lettera === "fine" && m.nome === n);
    return page.waitForFunction(ended, nome, { timeout }).then(
      () => true,
      () => false,
    );
  };
  return { ...opened, play };
}
