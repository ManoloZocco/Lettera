// Stress test of the editor's rendering, run against the real app in headless
// Chromium. Opens docs/test-documents/editor-stress.md the same way a template
// is opened (markdownToHtml → editor), checks the resulting document
// structure, then saves and reopens it twice to make sure the Markdown
// round-trip is lossless and stable.
//
//   npx vite --port 1420 &          # dev server (started here if not running)
//   NODE_PATH=$(npm root -g) node scripts/editor-stress/run.mjs [out-dir]
//
// Playwright is not a project dependency: install it globally or point
// NODE_PATH at a copy. Exit code is 1 when any check fails.

import { createRequire } from "node:module";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CHECKS, MUST_NOT_APPEAR } from "./checks.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const url = process.env.LETTERA_URL ?? "http://localhost:1420/";
const outDir = path.resolve(process.argv[2] ?? path.join(root, "scripts/editor-stress/out"));
const markdown = readFileSync(path.join(root, "docs/test-documents/editor-stress.md"), "utf8");
mkdirSync(outDir, { recursive: true });

async function serverUp() {
  try {
    return (await fetch(url)).ok;
  } catch {
    return false;
  }
}

let server = null;
if (!(await serverUp())) {
  server = spawn("npx", ["vite", "--port", "1420", "--strictPort"], { cwd: root, stdio: "ignore" });
  for (let i = 0; i < 60 && !(await serverUp()); i++) await new Promise((r) => setTimeout(r, 500));
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(e.message));
page.on("console", (m) => {
  // Tauri APIs are missing in a plain browser: those errors are expected, and
  // so is the 404 for the favicon that a full Chrome asks for on its own.
  if (m.location().url.endsWith("/favicon.ico")) return;
  if (m.type() === "error" && !/invoke|transformCallback|metadata|__TAURI/.test(m.text())) {
    pageErrors.push(m.text());
  }
});

await page.goto(url, { waitUntil: "networkidle" });

const result = await page.evaluate(
  async ({ markdown, checks, mustNotAppear }) => {
    // After a hot update Vite serves modules with a ?t= suffix: import the
    // URL the app actually loaded, or we would get a second, empty store.
    const loaded = (file) =>
      performance
        .getEntriesByType("resource")
        .map((e) => e.name)
        .filter((n) => n.includes(file))
        .pop() ?? file;
    const { useAppStore } = await import(loaded("/src/stores/app-store.ts"));
    const { markdownToHtml, htmlToMarkdown } = await import(loaded("/src/lib/markdown.ts"));
    const settle = () => new Promise((r) => setTimeout(r, 400));

    useAppStore.getState().setWelcomeSeen?.(true);
    useAppStore.getState().newFile();
    for (let i = 0; i < 50 && !useAppStore.getState().editor; i++) await settle();
    const editor = useAppStore.getState().editor;
    if (!editor) return { fatal: "editor never mounted" };

    // Markdown cannot open or close emphasis next to a space, so saving
    // moves boundary spaces out of their marks ("*inizio *" → "*inizio* ").
    // That is invisible: drop marks from edge whitespace before comparing.
    const normalize = (node) => {
      if (!node.content) return node;
      const out = [];
      const push = (text, marks) => {
        if (!text) return;
        const last = out[out.length - 1];
        if (last?.type === "text" && JSON.stringify(last.marks) === JSON.stringify(marks)) last.text += text;
        else out.push(marks ? { type: "text", text, marks } : { type: "text", text });
      };
      for (const child of node.content) {
        if (child.type !== "text") {
          out.push(normalize(child));
          continue;
        }
        const [, lead, core, trail] = child.text.match(/^(\s*)([\s\S]*?)(\s*)$/);
        push(lead);
        push(core, child.marks);
        push(trail);
      }
      return { ...node, content: out };
    };

    const load = async (md) => {
      editor.commands.setContent(markdownToHtml(md), { emitUpdate: false });
      await settle();
      // Footnote labels are renumbered on the first save ([^uno] → [^1]):
      // compare documents without the generated ids.
      const json = JSON.stringify(normalize(editor.getJSON()), (k, v) => (k === "id" ? undefined : v));
      return { json, html: editor.getHTML() };
    };

    const first = await load(markdown);
    await new Promise((r) => setTimeout(r, 1500)); // KaTeX and Mermaid render asynchronously
    const dom = editor.view.dom;
    const text = dom.innerText;
    const textNodes = [];
    const walker = document.createTreeWalker(dom, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) textNodes.push(walker.currentNode);
    const insideAll = (node, tags) => {
      const seen = new Set();
      for (let el = node.parentElement; el && el !== dom; el = el.parentElement) seen.add(el.tagName.toLowerCase());
      return tags.every((t) => seen.has(t));
    };

    const failures = [];
    for (const c of checks) {
      if (c.contains) {
        if (!text.includes(c.contains)) failures.push(`${c.name}: text "${c.contains}" not found`);
      } else if (c.marks) {
        if (!textNodes.some((n) => n.data.includes(c.text) && insideAll(n, c.marks))) {
          failures.push(`${c.name}: "${c.text}" not inside <${c.marks.join("> + <")}>`);
        }
      } else if (c.style) {
        const [prop, value] = c.style;
        const nodes = [...dom.querySelectorAll(c.selector)];
        const wrong = nodes.filter((n) => getComputedStyle(n, c.pseudo).getPropertyValue(prop) !== value);
        if (!nodes.length || wrong.length) {
          const got = wrong.length ? getComputedStyle(wrong[0], c.pseudo).getPropertyValue(prop) : "no element";
          failures.push(`${c.name}: ${c.selector}${c.pseudo ?? ""} ${prop} should be ${value}, got ${got}`);
        }
      } else {
        const nodes = [...dom.querySelectorAll(c.selector)];
        const matching = c.text ? nodes.filter((n) => n.textContent.includes(c.text)) : nodes;
        const ok = c.count != null ? matching.length === c.count : matching.length >= (c.min ?? 1);
        if (!ok) failures.push(`${c.name}: ${c.selector}${c.text ? ` ~ "${c.text}"` : ""} → ${matching.length}`);
      }
    }
    const prose = textNodes
      .filter((n) => !n.parentElement.closest("pre, code, .katex, .lettera-mermaid-diagram"))
      .map((n) => n.data)
      .join("");
    for (const s of mustNotAppear) {
      if (prose.includes(s)) failures.push(`raw syntax leaked into the text: "${s}"`);
    }

    const md2 = htmlToMarkdown(first.html);
    const second = await load(md2);
    const md3 = htmlToMarkdown(second.html);
    const third = await load(md3);

    if (first.json !== second.json) failures.push("round-trip changed the document (open → save → open)");
    if (md2 !== md3) failures.push("saved Markdown is not stable (second save differs from the first)");

    // Settings that change how the text looks must reach the text itself,
    // not only the editor's container.
    await load("Una riga sola.");
    const paragraph = () => dom.querySelector("p");
    const savedFont = useAppStore.getState().settings.fontFamily;
    for (const font of ["Inter", "JetBrains Mono"]) {
      useAppStore.getState().setFontFamily(font);
      await settle();
      const used = getComputedStyle(paragraph()).fontFamily.replace(/["']/g, "");
      if (!used.startsWith(font)) failures.push(`font setting "${font}" did not reach the text (got ${used})`);
    }
    useAppStore.getState().setFontFamily(savedFont);
    await settle();

    // Zoom applies once: at 150% a one-line paragraph is 1.5 times as tall.
    const savedZoom = useAppStore.getState().settings.editorZoom;
    useAppStore.getState().setEditorZoom(1);
    await settle();
    const baseHeight = paragraph().getBoundingClientRect().height;
    useAppStore.getState().setEditorZoom(1.5);
    await settle();
    const zoomRatio = paragraph().getBoundingClientRect().height / baseHeight;
    if (Math.abs(zoomRatio - 1.5) > 0.045) {
      failures.push(`zoom 150% should make the text 1.5× as tall, got ${zoomRatio.toFixed(2)}×`);
    }
    useAppStore.getState().setEditorZoom(savedZoom);
    await settle();

    await load(markdown);
    return { failures, md2, md3, html: first.html, json1: first.json, json2: second.json, json3: third.json };
  },
  { markdown, checks: CHECKS, mustNotAppear: MUST_NOT_APPEAR },
);

if (result.fatal) {
  console.error(result.fatal);
  process.exitCode = 1;
} else {
  writeFileSync(path.join(outDir, "loaded.html"), result.html);
  writeFileSync(path.join(outDir, "saved-1.md"), result.md2);
  writeFileSync(path.join(outDir, "saved-2.md"), result.md3);
  writeFileSync(path.join(outDir, "doc-1.json"), JSON.stringify(JSON.parse(result.json1), null, 1));
  writeFileSync(path.join(outDir, "doc-2.json"), JSON.stringify(JSON.parse(result.json2), null, 1));

  // Full-length screenshot of the editor column for a visual pass.
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    for (const el of document.querySelectorAll("*")) {
      const s = getComputedStyle(el);
      if (/(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight && el.querySelector(".ProseMirror")) {
        el.style.height = `${el.scrollHeight}px`;
        el.style.maxHeight = "none";
        el.style.overflow = "visible";
      }
    }
  });
  const box = await page.locator(".ProseMirror").first().boundingBox();
  await page.setViewportSize({ width: 1280, height: Math.ceil(box.y + box.height + 40) });
  await page.locator(".ProseMirror").first().screenshot({ path: path.join(outDir, "editor.png") });

  const failures = [...result.failures, ...pageErrors.map((e) => `page error: ${e}`)];
  console.log(`${CHECKS.length} structural checks, ${MUST_NOT_APPEAR.length} leak checks, round-trip, stability`);
  if (failures.length) {
    console.log(`\n${failures.length} failure(s):`);
    for (const f of failures) console.log(`  ✗ ${f}`);
    process.exitCode = 1;
  } else {
    console.log("all passed");
  }
  console.log(`\noutput in ${outDir}`);
}

await browser.close();
server?.kill();
