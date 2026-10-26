// Makes the Compile preview of the demo (src/demo/seed/compila.pdf) with the
// real Rust command: acts out the «libro» scene in the demo, takes the
// arguments the dialog passes to compile_project_to_pdf, points the images at
// the story's real files and runs `compile_for_demo`. Needs the demo served
// (PROVA_URL, `npx vite --mode demo --port 1438`) and Google Chrome.
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { openPage } from "./lib.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const story = path.join(root, "src/demo/seed/racconto");

const { browser, page } = await openPage();
await page.waitForTimeout(1500);
await page.evaluate(() => window.postMessage({ lettera: "scena", nome: "libro" }, location.origin));
await page.waitForFunction(() => window.__compilaArgs, null, { timeout: 60000 });
const args = await page.evaluate(() => window.__compilaArgs);
await browser.close();

// In the demo the files live under /Documenti; on disk, in the story folder.
const json = JSON.stringify(args).replace(
  /src=\\"[^"\\]*\/Immagini\//g,
  `src=\\"${pathToFileURL(story).href}/Immagini/`,
);
const dir = mkdtempSync(path.join(tmpdir(), "compila-"));
writeFileSync(path.join(dir, "args.json"), json);
execFileSync("cargo", ["test", "--lib", "compile_for_demo", "--", "--ignored", "--quiet"], {
  cwd: path.join(root, "src-tauri"),
  stdio: "inherit",
  env: { ...process.env, DEMO_COMPILE_ARGS: path.join(dir, "args.json"), DEMO_COMPILE_OUT: path.join(root, "src/demo/seed/compila.pdf") },
});
console.log("Anteprima del Compila scritta in src/demo/seed/compila.pdf");
