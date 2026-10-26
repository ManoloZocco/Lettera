/**
 * What the demo starts from: the vault with the sample story «Il tram delle
 * sette» (its chapters, notes, image and the history of one chapter), the
 * settings, a month of writing statistics and the recorded thesaurus answers.
 */
import type { WritingStats } from "@/lib/writing-stats";
import { DEMO_CONFIG_DIR, type DemoSeed } from "../backend";

/** The vault. */
export const DEMO_ROOT = "/Documenti";
/** The project in the vault. */
export const DEMO_PROJECT = `${DEMO_ROOT}/Il tram delle sette`;

const texts = import.meta.glob<string>(["./racconto/**/*.{md,json,py}", "./racconto/.lettera/**/*.md"], {
  query: "?raw",
  import: "default",
  eager: true,
});
const images = import.meta.glob<string>("./racconto/Immagini/*", { query: "?url", import: "default", eager: true });

/** Where a file of ./racconto lives in the vault: history goes in the vault's own .lettera. */
function vaultPath(file: string): string {
  const relative = file.replace(/^\.\/racconto\//, "");
  if (relative.startsWith(".lettera/history/")) {
    return `${DEMO_ROOT}/.lettera/history/Il tram delle sette/${relative.slice(".lettera/history/".length)}`;
  }
  // The notes sit next to the project, so they stay out of the manuscript.
  if (relative.startsWith("Appunti/")) return `${DEMO_ROOT}/${relative}`;
  return `${DEMO_PROJECT}/${relative}`;
}

/** A month of writing that ends today, with a streak of the last twelve days. */
function writingStats(today = new Date()): WritingStats {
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
      filesWorkedOn: words ? [`${DEMO_PROJECT}/Capitoli/05 Il ritorno.md`] : [],
    };
  });
  return { daily, monthly: [], longestStreak: 12 };
}

export const seed: DemoSeed = {
  files: {
    ...Object.fromEntries(Object.entries(texts).map(([file, text]) => [vaultPath(file), text])),
    [`${DEMO_CONFIG_DIR}/writing-stats.json`]: JSON.stringify(writingStats()),
  },
  settings: {
    welcomeSeen: true,
    themeMode: "auto",
    language: "it",
    spellcheckLanguage: "it",
    typingSound: "cherry-mx-brown",
    vaultFolder: DEMO_ROOT,
    dailyWordGoal: 500,
  },
  // Real answers, recorded with `dump_for_demo` in src-tauri/src/commands/thesaurus/mod.rs.
  thesaurus: () => import("./thesaurus.json").then((m) => m.default),
};

/** Files that are not text, served next to the demo, by their path in the vault. */
export const assets: Record<string, string> = Object.fromEntries(
  Object.entries(images).map(([file, url]) => [vaultPath(file), url]),
);
