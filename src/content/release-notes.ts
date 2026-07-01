/**
 * Central source of user-facing release notes.
 *
 * The newest entry must be at the top. `CURRENT_VERSION` is the single
 * source of truth that drives the "What's New" auto-open logic and the
 * dynamic About panel. Keep it in lockstep with `package.json`'s
 * `version` field.
 */

export type ReleaseTag = "new" | "improved" | "fixed";

export interface ReleaseHighlight {
  title: string;
  description: string;
  tag?: ReleaseTag;
}

export interface ReleaseNote {
  /** Semver string, e.g. "0.1.0". */
  version: string;
  /** ISO date, e.g. "2026-04-16". */
  date: string;
  highlights: ReleaseHighlight[];
}

/**
 * Build-time fallback. Prefer the runtime value from Tauri's
 * `@tauri-apps/api/app` `getVersion()` when available, then
 * `import.meta.env.VITE_APP_VERSION`, then this constant.
 */
const ENV_VERSION = (
  import.meta.env as unknown as { VITE_APP_VERSION?: string }
).VITE_APP_VERSION;

export const CURRENT_VERSION: string = ENV_VERSION ?? "0.1.0";

/**
 * ISO timestamp of the commit this build was produced from. Populated at
 * build-time via `VITE_BUILD_DATE` (see release-build.yml); `undefined` for
 * unreleased dev builds, where callers should fall back to the newest
 * hand-written `RELEASE_NOTES` entry's date instead.
 */
export const BUILD_DATE: string | undefined = (
  import.meta.env as unknown as { VITE_BUILD_DATE?: string }
).VITE_BUILD_DATE;

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    version: "0.2.4",
    date: "2026-07-01",
    highlights: [
      {
        tag: "new",
        title: "Stili tabella personalizzabili",
        description:
          "Ogni tabella ha ora una densità (compatta / normale / prosa) e uno stile di bordi (tutti / solo orizzontali / nessuno) impostabili dal menu della tabella.",
      },
      {
        tag: "fixed",
        title: "Preset tabella visibili in editor",
        description:
          "Densità e bordi scelti per una tabella ora si vedono subito mentre scrivi, non solo dopo il salvataggio o l'esportazione.",
      },
      {
        tag: "fixed",
        title: "Struttura e Statistiche aggiornate al cambio scheda",
        description:
          "I pannelli Struttura e Statistiche nella sidebar restavano fermi sul documento della scheda precedente; ora si aggiornano subito quando cambi scheda.",
      },
      {
        tag: "fixed",
        title: "Data corretta in \"Novità\"",
        description:
          "Il dialogo Novità mostrava sempre la data dell'ultima voce di changelog scritta a mano; ora mostra la data reale della build in uso.",
      },
      {
        tag: "improved",
        title: "Handle di blocco più leggibile",
        description:
          "L'handle di trascinamento nel margine sinistro non si sovrappone più al testo del blocco.",
      },
    ],
  },
  {
    version: "0.2.2",
    date: "2026-06-11",
    highlights: [
      {
        tag: "new",
        title: "Notifica aggiornamenti in-app",
        description:
          "Lettera controlla in background la presenza di nuove versioni all'avvio e mostra un banner discreto con un pulsante per aggiornare e riavviare.",
      },
    ],
  },
  {
    version: "0.2.0",
    date: "2026-06-11",
    highlights: [
      {
        tag: "improved",
        title: "Apertura file istantanea",
        description:
          "L'editor non si rimonta più al cambio scheda: il cambio tra file è ora immediato, senza la girandola macOS.",
      },
      {
        tag: "fixed",
        title: "Frontmatter YAML preservato",
        description:
          "I blocchi --- ... --- nei file Markdown vengono estratti prima del parsing e riscritti intatti al salvataggio.",
      },
      {
        tag: "improved",
        title: "Rinomina sincronizzata nelle schede",
        description:
          "Rinominare un file dalla sidebar o da Finder aggiorna immediatamente il percorso e il titolo nelle schede aperte.",
      },
      {
        tag: "improved",
        title: "Backup dei file non salvati",
        description:
          "I file 'senza titolo' con contenuto vengono inclusi nei backup automatici come scratch_<titolo>.md.",
      },
      {
        tag: "improved",
        title: "Scorciatoie personalizzabili",
        description:
          "Clicca qualsiasi scorciatoia nel pannello Impostazioni per riassegnarla; rilevamento conflitti incluso.",
      },
      {
        tag: "fixed",
        title: "Palette comandi e dialogo compilazione",
        description:
          "La palette non esce più dallo schermo su viewport piccoli; il dialogo di compilazione non viene tagliato.",
      },
    ],
  },
  {
    version: "0.1.0",
    date: "2026-04-16",
    highlights: [
      {
        tag: "new",
        title: "Card Presenter mode",
        description:
          "Present your cards fullscreen with speaker notes, a live timer, and ← → navigation.",
      },
      {
        tag: "new",
        title: "Native menu bar",
        description:
          "Full File / Edit / View / Window / Help menus with keyboard shortcuts on macOS.",
      },
      {
        tag: "new",
        title: "PDF export for Card Mode",
        description:
          "Export your cards as a PDF slide deck, ready to share or print.",
      },
      {
        tag: "new",
        title: "Global Command Palette",
        description:
          "The palette now works from the Start Screen and is independent of the editor instance.",
      },
      {
        tag: "improved",
        title: "Distraction-free mode",
        description:
          "Edge-threshold reveal replaces hover detection; pane tabs are now hidden as well.",
      },
      {
        tag: "improved",
        title: "Document Outline",
        description:
          "Scroll-spy highlighting for the active heading, plus collapsible H2 → H3 chevrons.",
      },
      {
        tag: "improved",
        title: "Find & Replace accessibility",
        description:
          "Full ARIA labels, proper tab order, and a live-region match count for screen readers.",
      },
      {
        tag: "improved",
        title: "Reduced motion",
        description:
          "Honors the OS `prefers-reduced-motion` setting globally, across Framer Motion and CSS.",
      },
      {
        tag: "improved",
        title: "Sidebar polish",
        description:
          "Mini-toolbar (new file / folder, sort, collapse), F2 rename, and a Recent section.",
      },
      {
        tag: "fixed",
        title: "Drag-handle noise",
        description:
          "Removed stray console logging from the block drag lifecycle.",
      },
    ],
  },
];
