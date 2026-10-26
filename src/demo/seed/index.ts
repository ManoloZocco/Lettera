/**
 * What the demo starts from: the sample story, the settings and the recorded
 * thesaurus answers. Filled by the story's own files (see Task 3 of the plan).
 */
import type { DemoSeed } from "../backend";

export const DEMO_ROOT = "/Documenti/Il tram delle sette";

export const seed: DemoSeed = {
  files: {
    [`${DEMO_ROOT}/Il tram delle sette.md`]: "# Il tram delle sette\n\nIl tram arrivò in ritardo, come ogni lunedì.\n",
  },
  settings: {
    welcomeSeen: true,
    themeMode: "paper",
    language: "it",
    spellcheckLanguage: "it",
    typingSound: "cherry-mx-brown",
    vaultFolder: DEMO_ROOT,
  },
  thesaurus: {},
};

/** Files that are not text, served next to the demo, by absolute path. */
export const assets: Record<string, string> = {};
