/**
 * The scenes of the website's story, one per chapter of the page
 * (docs/superpowers/specs/2026-10-26-sito-lettera-viva-design.md). Each one
 * starts from the state `resetFor` leaves and only uses what a person could
 * do: typing, clicking, the app's own commands.
 */
import { useAppStore } from "@/stores/app-store";
import type { Scene, SceneName, Stage } from "./director";
import { invoke } from "./tauri-core";
import { DEMO_PROJECT, DEMO_ROOT, seed } from "./seed";

/** Where the scenes keep the documents they write from scratch. */
const SCRATCH = `${DEMO_ROOT}/Prove`;

const store = () => useAppStore.getState();
const editor = () => store().editor;

/** Waits until `ready` is true, up to `ms`. */
async function until(ready: () => boolean, ms = 3000): Promise<void> {
  for (let t = 0; t < ms && !ready(); t += 50) await new Promise((r) => setTimeout(r, 50));
}

/** The first element matching `selector`, once it is there. */
async function find<T extends Element = HTMLElement>(selector: string, ms = 3000): Promise<T> {
  await until(() => document.querySelector(selector) !== null, ms);
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Nella scena manca ${selector}`);
  return el;
}

/** Document position of the first occurrence of `text`, and its end. */
function rangeOf(text: string): { from: number; to: number } {
  const ed = editor();
  let found: { from: number; to: number } | null = null;
  ed?.state.doc.descendants((node, pos) => {
    if (found || !node.isText) return;
    const i = node.text!.indexOf(text);
    if (i >= 0) found = { from: pos + i, to: pos + i + text.length };
  });
  if (!found) throw new Error(`Nella scena manca il testo «${text}»`);
  return found;
}

/**
 * Opens `path` with `markdown` as its content, or the story's own text: a
 * scene always finds the document as it was, whatever came before it.
 */
async function openDocument(path: string, markdown = seed.files[path]): Promise<void> {
  if (markdown !== undefined) await invoke("write_text_file", { path, text: markdown });
  await store().openFile(path);
  // The tab switches before the editor holds the text: wait for the text.
  const firstWords = markdown?.replace(/^[#>\s]+/, "").split(/\s+/).slice(0, 2).join(" ") ?? "";
  const isText = /\.(md|markdown|txt)$/.test(path);
  await until(() => store().currentFile === path && (!isText || Boolean(editor()?.getText().includes(firstWords))), 8000);
  if (markdown === "") editor()?.commands.focus("start");
}

/** Every scene starts from here: one document, no panels, normal writing. */
export async function resetFor(name: SceneName): Promise<void> {
  const s = store();
  s.setSettingsOpen(false);
  s.setCompileDialogOpen(false);
  s.setCommandPaletteVisible(false);
  if (s.splitMode !== "none") s.closeSplit();
  s.setWritingMode("normal");
  if (s.typewriterMode) s.toggleTypewriterMode();
  s.setSidebarOpen(false);
  s.setAmbientPlaying(false);
  for (const tab of [...store().panes[0].tabs, ...store().panes[1].tabs]) store().closeTab(tab.id);
  await openDocument(...SCENE_DOCUMENTS[name]);
  // Opening a chapter of the project shows the project in the sidebar: the
  // window on the page is small, and only the scenes about the project want it.
  store().setSidebarOpen(false);
}

const FORMA_SCRITTA = [
  "## Il tram delle sette",
  "",
  "Alle sette **in punto** il tram partì. «Aspetti!» gridò Marta — e corse.",
  "",
  "> [!tip]",
  "> Nota: controllare l'orario del 1958.",
  "",
  "> Certe coincidenze vanno annotate.",
  "",
  "- [x] Rileggere il primo capitolo",
  "- [ ] Cercare una foto del tram",
  "",
].join("\n");

const SCENE_DOCUMENTS: Record<SceneName, [string, string?]> = {
  apertura: [`${SCRATCH}/Una lettera.md`, ""],
  forma: [`${SCRATCH}/Forma.md`, ""],
  blocchi: [`${DEMO_PROJECT}/Capitoli/02 La fermata.md`],
  formule: [`${SCRATCH}/Formule e diagrammi.md`, ""],
  diviso: [`${DEMO_PROJECT}/Capitoli/01 Lunedì.md`],
  focus: [`${DEMO_PROJECT}/Capitoli/01 Lunedì.md`],
  tastiere: [`${DEMO_PROJECT}/Capitoli/04 La pioggia.md`],
  atmosfera: [`${DEMO_PROJECT}/Capitoli/04 La pioggia.md`],
  sinonimi: [`${DEMO_PROJECT}/Capitoli/03 Marta.md`],
  libro: [`${DEMO_PROJECT}/Capitoli/02 La fermata.md`],
  "ogni-giorno": [`${DEMO_PROJECT}/Capitoli/05 Il ritorno.md`],
  "vetrina-scrivere": [`${SCRATCH}/Forma.md`, FORMA_SCRITTA],
  "vetrina-tabelle": [`${DEMO_ROOT}/Appunti/Personaggi.md`],
  "vetrina-formule": [`${DEMO_ROOT}/Appunti/Struttura.md`],
  "vetrina-modalita": [`${DEMO_PROJECT}/Capitoli/01 Lunedì.md`],
  "vetrina-card": [`${DEMO_PROJECT}/Capitoli/03 Marta.md`],
  "vetrina-suoni": [`${DEMO_PROJECT}/Capitoli/04 La pioggia.md`],
  "vetrina-thesaurus": [`${DEMO_PROJECT}/Capitoli/03 Marta.md`],
  "vetrina-statistiche": [`${DEMO_PROJECT}/Capitoli/05 Il ritorno.md`],
  "vetrina-progetti": [`${DEMO_PROJECT}/Capitoli/01 Lunedì.md`],
  "vetrina-compila": [`${DEMO_PROJECT}/Capitoli/02 La fermata.md`],
  "vetrina-versioni": [`${DEMO_PROJECT}/Capitoli/02 La fermata.md`],
  "vetrina-aspetto": [`${DEMO_PROJECT}/Capitoli/01 Lunedì.md`],
  "vetrina-palette": [`${DEMO_PROJECT}/Capitoli/01 Lunedì.md`],
  "vetrina-codice": [`${DEMO_ROOT}/Appunti/conta_parole.py`],
};

/** Opens the story as a project in the sidebar, on the given tab. */
async function showProject(tab: "files" | "versions" | "stats"): Promise<void> {
  const s = store();
  const manifest = JSON.parse(await invoke<string>("read_file", { path: `${DEMO_PROJECT}/lettera.json` }));
  s.setCurrentFolder(DEMO_PROJECT);
  s.setFileTree(await invoke("read_directory", { path: DEMO_PROJECT }));
  await s.openProject(DEMO_PROJECT, manifest);
  s.setSidebarActiveTab(tab);
  s.setSidebarOpen(true);
}

/** Still pictures: each leaves the app showing one group of features. */
const vetrine: Partial<Record<SceneName, Scene>> = {
  "vetrina-scrivere": async (stage) => {
    // The formatting bar hides when the editor loses the focus; the focus
    // lands a frame later and takes the browser's selection with it.
    editor()!.commands.focus();
    await stage.wait(250);
    const { from, to } = rangeOf("in punto");
    stage.select(from, to);
    await find('[role="toolbar"] button[aria-label^="Evidenzia"]').catch(() => null);
    await stage.wait(600);
  },
  "vetrina-tabelle": async (stage) => {
    const { from } = rangeOf("Marta");
    stage.select(from, from);
    await stage.wait(600);
  },
  "vetrina-formule": (stage) => stage.wait(1500),
  "vetrina-modalita": async (stage) => {
    store().setFocusModeScope("sentence");
    store().setWritingMode("focus");
    const { to } = rangeOf("Nessuno alzò gli occhi.");
    stage.select(to, to);
    await stage.wait(600);
  },
  "vetrina-card": async (stage) => {
    store().toggleCardMode(editor());
    await stage.wait(2000);
  },
  "vetrina-suoni": async (stage) => {
    await stage.click(await findText("[aria-label='Barra di stato'] button", "Suoni", { exact: true }));
    for (const [name, volume] of [["Pioggia", 0.75], ["Caminetto", 0.45], ["Caffè", 0.2]] as const) {
      store().setAmbientChannel(channelOf(name), { on: true, volume });
    }
    await stage.wait(800);
  },
  "vetrina-thesaurus": async (stage) => {
    const { from, to } = rangeOf("cantavamo");
    stage.select(from, to);
    await stage.press(editor()!.view.dom, "T", { shift: true, mod: true });
    await findText("[role='dialog'] button, [role='listbox'] [role='option']", "canticchiavamo");
    await stage.wait(400);
  },
  "vetrina-statistiche": async (stage) => {
    await showProject("stats");
    await stage.click(await findText("button", "Mese", { exact: true }));
    await stage.wait(800);
  },
  "vetrina-progetti": async (stage) => {
    await showProject("files");
    store().toggleSplit();
    await until(() => document.querySelectorAll(".editor-pane .ProseMirror").length === 2);
    await store().openFileInPane(`${DEMO_PROJECT}/Capitoli/02 La fermata.md`, 1);
    await stage.wait(1200);
  },
  "vetrina-compila": async (stage) => {
    await showProject("files");
    store().setCompileDialogOpen(true);
    await find("iframe[src$='.pdf'], embed, object", 8000).catch(() => null);
    await stage.wait(2500);
  },
  "vetrina-versioni": async (stage) => {
    await showProject("versions");
    await stage.click(await find("ul li button[aria-expanded]"));
    await stage.wait(800);
  },
  "vetrina-aspetto": async (stage) => {
    store().setSettingsInitialTab("appearance");
    store().setSettingsOpen(true);
    await stage.wait(1200);
  },
  "vetrina-palette": async (stage) => {
    store().setCommandPaletteInitialQuery("callout");
    store().setCommandPaletteVisible(true);
    await stage.wait(900);
  },
  "vetrina-codice": (stage) => stage.wait(1200),
};

const apertura: Scene = async (stage) => {
  await stage.wait(600);
  await stage.type("Cara scrittrice, caro scrittore,\nqui c'è solo la pagina. Il resto ti aspetta al bordo.");
};

const forma: Scene = async (stage) => {
  await stage.wait(400);
  await stage.type("## Il tram delle sette\nAlle sette **in punto** il tram partì. <<Aspetti!>> gridò Marta -- e corse.\n");
  await stage.type("Nota: controllare l'orario del 1958.\n> Certe coincidenze vanno annotate.");
  await stage.wait(500);
  await highlightNested(stage, "in punto");
  await stage.wait(600);
  const { from } = rangeOf("Nota: controllare");
  await stage.moveTo(blockAt(from));
  stage.select(from, from);
  editor()!.chain().focus().setCalloutType("tip").run();
};

/** Selects `text` and adds highlight and italic from the formatting bar. */
async function highlightNested(stage: Stage, text: string): Promise<void> {
  const { from, to } = rangeOf(text);
  stage.select(from, to);
  for (const label of ["Evidenzia", "Corsivo"]) {
    const button = await find(`[role="toolbar"] button[aria-label^="${label}"]`);
    await stage.click(button);
    await stage.wait(350);
  }
}

/** The top-level block element of the editor at document position `pos`. */
function blockAt(pos: number): HTMLElement {
  const view = editor()!.view;
  let node = view.domAtPos(pos).node as Node;
  while (node.parentNode && node.parentNode !== view.dom) node = node.parentNode;
  return node as HTMLElement;
}

/** Hovers `block` the way a mouse does, so the block handle shows up beside it. */
async function hover(stage: Stage, block: HTMLElement): Promise<void> {
  const r = block.getBoundingClientRect();
  const point = { x: r.left + 40, y: r.top + Math.min(r.height / 2, 14) };
  await stage.moveTo(point);
  window.dispatchEvent(new MouseEvent("mousemove", { clientX: point.x, clientY: point.y, bubbles: true }));
  await stage.wait(250);
}

const blocchi: Scene = async (stage) => {
  await stage.wait(500);
  const ed = editor()!;
  const dialogue = blockAt(rangeOf("Lei suona?").from);
  await hover(stage, dialogue);
  const grip = await find(".block-handle-container [title='Trascina per riordinare']");
  const target = blockAt(rangeOf("Alla fermata di via dei Mille").from).getBoundingClientRect();
  await stage.drag(grip, { x: target.left + 40, y: target.top + 4 });
  await stage.wait(700);
  await hover(stage, blockAt(rangeOf("Una volta").from));
  await stage.click(await find(".block-handle-container button[aria-label='Trasforma in']"));
  await stage.wait(400);
  await stage.click(await findText("[role='menu'] [role^='menuitem']", "Citazione", { exact: true }));
  await stage.wait(300);
  ed.commands.focus();
};

const formule: Scene = async (stage) => {
  await stage.wait(400);
  await stage.type("Il ritardo del tram, se la linea è lunga d e il tram va a velocità v:\n");
  editor()!.commands.setMathBlock();
  const formula = await find<HTMLElement>(".lettera-math-block.is-editing .lettera-math-input");
  await stage.typeInField(formula, String.raw`t = \frac{d}{v} + 7\,\text{min}`);
  await stage.press(formula, "Enter");
  await stage.wait(500);
  editor()!.chain().focus("end").createParagraphNear().run();
  await stage.type("Le fermate del racconto:\n");
  editor()!.commands.setMermaidDiagram();
  const diagram = await find<HTMLElement>(".lettera-mermaid-diagram.is-editing .lettera-mermaid-input");
  await stage.typeInField(diagram, "graph LR\n  A[Lunedì] --> B[La fermata]\n  B --> C[Marta]\n  C --> D[Il ritorno]");
  await stage.press(diagram, "Enter");
  await stage.wait(600);
};

const diviso: Scene = async (stage) => {
  await stage.wait(400);
  store().toggleSplit();
  await until(() => document.querySelectorAll(".editor-pane .ProseMirror").length === 2);
  await stage.wait(500);
  const right = document.querySelectorAll<HTMLElement>(".editor-pane")[1];
  if (!right) throw new Error("Nella scena manca il secondo riquadro");
  const scroller = right.querySelector<HTMLElement>(".overflow-y-auto") ?? right;
  await stage.moveTo(scroller);
  scroller.scrollTo({ top: scroller.scrollHeight, behavior: "smooth" });
  await stage.wait(900);
  const rightEditor = right.querySelector<HTMLElement>(".ProseMirror")!;
  await stage.click(rightEditor.lastElementChild ?? rightEditor);
  await until(() => store().activePaneIndex === 1);
  editor()!.commands.focus("end");
  await stage.type(" Il tram ripartì senza di lei, e per la prima volta non le dispiacque.");
};

const focus: Scene = async (stage) => {
  await stage.wait(300);
  const s = store();
  s.setFocusModeScope("sentence");
  s.setWritingMode("focus");
  const { from, to } = rangeOf("Nessuno alzò gli occhi.");
  stage.select(to, to);
  await stage.moveTo(blockAt(from));
  await stage.wait(1800);
  s.setFocusModeScope("paragraph");
  await stage.wait(1800);
  if (!store().typewriterMode) store().toggleTypewriterMode();
  await stage.type(" Fuori, la città si svegliava piano.");
  await stage.wait(1200);
  store().setWritingMode("distraction");
  await stage.wait(1500);
};

const tastiere: Scene = async (stage) => {
  store().setSettingsInitialTab("sounds");
  store().setSettingsOpen(true);
  await stage.wait(700);
  for (const name of ["Cherry MX Brown", "Cherry MX", "Topre", "Cherry MX Brown"]) {
    await stage.click(await findText("[role='dialog'] [role='group'] button", name, { exact: true }));
    await stage.wait(900);
  }
};

const atmosfera: Scene = async (stage) => {
  await stage.wait(300);
  await stage.click(await findText("[aria-label='Barra di stato'] button", "Suoni", { exact: true }));
  const mixer = await find("[role='dialog'][aria-label='Suoni ambientali']");
  for (const [name, volume] of [["Pioggia", 0.75], ["Caminetto", 0.45], ["Caffè", 0.2]] as const) {
    await stage.click(await find(`[role='dialog'] button[data-channel-name='${name}']`));
    store().setAmbientChannel(channelOf(name), { volume });
    await stage.wait(500);
  }
  await stage.moveTo(mixer);
  await stage.wait(800);
  store().saveAmbientMix("Notte di pioggia");
};

function channelOf(name: string) {
  return ({ Pioggia: "rain", Caminetto: "fireplace", Caffè: "cafe" } as const)[name as "Pioggia"];
}

const sinonimi: Scene = async (stage) => {
  await stage.wait(400);
  const { from, to } = rangeOf("cantavamo");
  await stage.moveTo(blockAt(from));
  stage.select(from, to);
  await stage.wait(400);
  await stage.press(editor()!.view.dom, "T", { shift: true, mod: true });
  const choice = await findText("[role='dialog'] button, [role='listbox'] [role='option']", "canticchiavamo");
  await stage.wait(1200);
  await stage.click(choice);
};

const libro: Scene = async (stage) => {
  const s = store();
  const manifest = JSON.parse(await invoke<string>("read_file", { path: `${DEMO_PROJECT}/lettera.json` }));
  s.setCurrentFolder(DEMO_PROJECT);
  s.setFileTree(await invoke("read_directory", { path: DEMO_PROJECT }));
  await s.openProject(DEMO_PROJECT, manifest);
  s.setSidebarActiveTab("files");
  s.setSidebarOpen(true);
  await stage.wait(1200);
  await stage.click(await findText("button", "Compila Progetto", { exact: true }));
  await stage.wait(3000);
  s.setCompileDialogOpen(false);
  s.setSidebarActiveTab("versions");
  await stage.wait(1200);
  await stage.click(await find("ul li button[aria-expanded]"));
  await stage.wait(1500);
};

const ogniGiorno: Scene = async (stage) => {
  const s = store();
  s.setSidebarActiveTab("stats");
  s.setSidebarOpen(true);
  await stage.wait(800);
  await stage.click(await findText("[aria-label='Barra di stato'] button", "Pomodoro", { exact: true }));
  await stage.click(await findText("button", "Avvia", { exact: true }));
  await stage.wait(600);
  await stage.press(document.body, "Escape");
  editor()!.commands.focus("end");
  await stage.type(" Il giorno dopo, Marta comprò un quaderno nuovo.");
  await stage.wait(1500);
};

/** The first element matching `selector` whose text includes `text` (or is `text`, with `exact`). */
async function findText(selector: string, text: string, { exact = false, ms = 3000 } = {}): Promise<HTMLElement> {
  const matches = (el: HTMLElement) => (exact ? el.textContent?.trim() === text : el.textContent?.includes(text));
  const pick = () => [...document.querySelectorAll<HTMLElement>(selector)].find(matches);
  await until(() => Boolean(pick()), ms);
  const el = pick();
  if (!el) throw new Error(`Nella scena manca «${text}» (${selector})`);
  return el;
}

export const scenes: Partial<Record<SceneName, Scene>> = {
  ...vetrine,
  apertura,
  forma,
  blocchi,
  formule,
  diviso,
  focus,
  tastiere,
  atmosfera,
  sinonimi,
  libro,
  "ogni-giorno": ogniGiorno,
};
