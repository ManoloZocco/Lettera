/**
 * What the demo starts from: the vault with the sample story «Il tram delle
 * sette» (its chapters, notes, image and the history of one chapter), the
 * documents the scenes of the website open, each describing what its scene
 * shows, the settings, a month of writing statistics and the recorded
 * thesaurus answers.
 * With `?lang=en` (see ../lang.ts) the same vault comes in English, as «The
 * Seven O'Clock Tram», and the app speaks English.
 */
import type { WritingStats } from "@/lib/writing-stats";
import { DEMO_CONFIG_DIR, type DemoSeed } from "../backend";
import { DEMO_LANG, type DemoLang } from "../lang";

/**
 * The names of the vault in each language: the vault, the story's folder,
 * the story, its notes and the scenes' own documents.
 */
const PLACES = {
  it: { root: "/Documenti", folder: "./racconto/", project: "Il tram delle sette", notes: "Appunti", drafts: "Prove" },
  en: { root: "/Documents", folder: "./racconto-en/", project: "The Seven O'Clock Tram", notes: "Notes", drafts: "Drafts" },
} as const;

const texts = import.meta.glob<string>(["./racconto*/**/*.{md,json,py}", "./racconto*/.lettera/**/*.md"], {
  query: "?raw",
  import: "default",
  eager: true,
});
const images = import.meta.glob<string>(["./racconto/Immagini/*", "./racconto-en/Images/*"], {
  query: "?url",
  import: "default",
  eager: true,
});

/** The files of the vault in `lang`, by their path in ./racconto(-en). */
const ofLang = (lang: DemoLang, files: Record<string, string>) =>
  Object.entries(files).filter(([file]) => file.startsWith(PLACES[lang].folder));

/** The vault. */
export const DEMO_ROOT = PLACES[DEMO_LANG].root;
/** The project in the vault. */
export const DEMO_PROJECT = `${DEMO_ROOT}/${PLACES[DEMO_LANG].project}`;
/** The folder of the scenes' documents, next to the project. */
export const DEMO_DRAFTS = `${DEMO_ROOT}/${PLACES[DEMO_LANG].drafts}`;

/** Where a file of ./racconto(-en) lives in the vault: history goes in the vault's own .lettera. */
function vaultPath(lang: DemoLang, file: string): string {
  const { root, folder, project, notes, drafts } = PLACES[lang];
  const relative = file.slice(folder.length);
  if (relative.startsWith(".lettera/history/")) {
    return `${root}/.lettera/history/${project}/${relative.slice(".lettera/history/".length)}`;
  }
  // The notes and the scenes' documents sit next to the project, so they stay out of the manuscript.
  if (relative.startsWith(`${notes}/`) || relative.startsWith(`${drafts}/`)) return `${root}/${relative}`;
  return `${root}/${project}/${relative}`;
}

/** A month of writing that ends today, with a streak of the last twelve days. */
function writingStats(lastChapter: string, today = new Date()): WritingStats {
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const daily = Array.from({ length: 30 }, (_, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const words = i === 0 ? 0 : i < 12 ? 520 + ((i * 137) % 380) : i % 3 === 0 ? 0 : 180 + ((i * 89) % 300);
    return {
      date: iso(date),
      wordsWritten: words,
      activeSeconds: words * 3,
      pomodorosCompleted: Math.floor(words / 400),
      filesWorkedOn: words ? [lastChapter] : [],
    };
  });
  return { daily, monthly: [], longestStreak: 12 };
}

/** The vault, the settings and the thesaurus answers of the demo in `lang`. */
export function buildSeed(lang: DemoLang): { seed: DemoSeed; assets: Record<string, string>; chapters: string[] } {
  const { root, project } = PLACES[lang];
  const vault = Object.fromEntries(ofLang(lang, texts).map(([file, text]) => [vaultPath(lang, file), text]));
  // The chapters, in order, as the project's binder lists them.
  const manifest = JSON.parse(vault[`${root}/${project}/lettera.json`]!) as { tree: { path: string }[] };
  const chapters = manifest.tree.map((item) => `${root}/${project}/${item.path}`);
  const seed: DemoSeed = {
    files: {
      ...vault,
      [`${DEMO_CONFIG_DIR}/writing-stats.json`]: JSON.stringify(writingStats(chapters[chapters.length - 1]!)),
    },
    settings: {
      welcomeSeen: true,
      themeMode: "auto",
      language: lang,
      spellcheckLanguage: lang,
      typingSound: "cherry-mx-brown",
      vaultFolder: root,
      dailyWordGoal: 500,
    },
    // Real answers, recorded with `dump_for_demo` in src-tauri/src/commands/thesaurus/mod.rs.
    thesaurus: () =>
      (lang === "en" ? import("./thesaurus.en.json") : import("./thesaurus.json")).then((m) => m.default),
  };
  /** Files that are not text, served next to the demo, by their path in the vault. */
  const assets = Object.fromEntries(ofLang(lang, images).map(([file, url]) => [vaultPath(lang, file), url]));
  return { seed, assets, chapters };
}

/** The vault of the demo, its assets and the story's chapters in order. */
export const { seed, assets, chapters: DEMO_CHAPTERS } = buildSeed(DEMO_LANG);
