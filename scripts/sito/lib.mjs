// Shared by the site tools: the demo build of Lettera in a headless system
// Chrome, which never takes the focus away from whoever is using the Mac.
import { chromium } from "playwright-core";

/** Where the demo is served: `npx vite --mode demo` or the built dist-prova/. */
export const DEMO_URL = process.env.PROVA_URL ?? "http://localhost:1438/";

/**
 * Opens `url` at the given size. Console errors and page errors are collected
 * in `problems`, so a script can fail on them.
 */
export async function openPage(
  url = DEMO_URL,
  { width = 1280, height = 800, scale = 2, colorScheme = "light", waitUntil = "networkidle" } = {},
) {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme, locale: "it-IT" });
  const problems = [];
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`console: ${m.text()}`);
  });
  await page.goto(url, { waitUntil });
  return { browser, page, problems };
}
