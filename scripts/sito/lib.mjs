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
  { width = 1280, height = 800, scale = 2, colorScheme = "light", locale = "it-IT", waitUntil = "networkidle", init, before, device } = {},
) {
  const inWebKit = devices[device]?.defaultBrowserType === "webkit";
  const browser = inWebKit ? await webkit.launch() : await chromium.launch({ channel: "chrome", headless: true });
  const screen = device ? devices[device] : { viewport: { width, height }, deviceScaleFactor: scale };
  const page = await browser.newPage({ ...screen, colorScheme, locale });
  if (init) await page.addInitScript(init);
  // Before the page loads: routes, for instance.
  if (before) await before(page);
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
 * whether it reached its end. With `frame` (a selector) `url` is a page that
 * holds the demo in that iframe, as the website does, and the scenes are
 * asked of the iframe.
 */
export async function openDemo(url = DEMO_URL, { frame, ...options } = {}) {
  const opened = await openPage(url, {
    ...options,
    // Before the demo's own scripts: «pronta» comes as soon as it has drawn.
    // Each message keeps the time it arrived (`at`, ms since the epoch).
    init: () => {
      window.__messaggi = [];
      window.addEventListener("message", (e) =>
        window.__messaggi.push(e.data && typeof e.data === "object" ? { ...e.data, at: Date.now() } : e.data),
      );
    },
  });
  const { page } = opened;
  await page.waitForFunction(() => window.__messaggi.some((m) => m?.lettera === "pronta"), null, { timeout: 30000 });
  const play = async (nome, timeout = 60000) => {
    // Only an end that comes after this request: the same scene may have ended before.
    const from = await page.evaluate(
      ([n, f]) => {
        const target = f ? document.querySelector(f).contentWindow : window;
        const seen = window.__messaggi.length;
        target.postMessage({ lettera: "scena", nome: n }, location.origin);
        return seen;
      },
      [nome, frame],
    );
    const ended = ([n, i]) => window.__messaggi.slice(i).some((m) => m?.lettera === "fine" && m.nome === n);
    return page.waitForFunction(ended, [nome, from], { timeout }).then(
      () => true,
      () => false,
    );
  };
  return { ...opened, play };
}
