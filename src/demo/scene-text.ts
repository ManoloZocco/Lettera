/**
 * The words the scenes need in each language of the demo: their documents,
 * the sentences they look for and what they type. The scenes of the page's
 * story describe what they show as it happens, in documents of their own
 * (the drafts folder of the vault, see seed/index.ts); the showcase scenes,
 * which make the photos of the catalog, keep the sample story. The app's own
 * labels come from its translations instead (i18n).
 */
import { shortcut } from "./keys";
import { DEMO_LANG } from "./lang";

const PALETTE = shortcut("Ctrl+K");

const IT = {
  /** The documents the scenes write from scratch, in the scenes' folder. */
  letter: "Una lettera.md",
  form: "Forma.md",
  formulas: "Formule e diagrammi.md",
  /** The scenes' documents written beforehand, in the scenes' folder. */
  blocks: "Blocchi.md",
  split: "Il foglio diviso.md",
  focus: "Focus.md",
  synonyms: "Sinonimi.md",
  sounds: "Suoni.md",
  everyDay: "Ogni giorno.md",
  /** Notes of the story. */
  characters: "Appunti/Personaggi.md",
  structure: "Appunti/Struttura.md",
  code: "Appunti/conta_parole.py",

  /** What the scenes look for in their documents. */
  formSelect: "queste parole",
  formNoteStart: "Nota:",
  blockMoved: "Prendo questo paragrafo",
  blockTarget: "Ogni paragrafo è un blocco",
  blockToQuote: "Con l'icona accanto",
  focusSentence: "Questa è la frase su cui sono, e la vedi accesa.",
  /** The word the thesaurus scene looks up, and the synonym it picks. */
  synonymWord: "cantavamo",
  synonymPick: "canticchiavamo",
  /** What the showcase scenes look for in the story. */
  sharp: "in punto",
  nobodyLookedUp: "Nessuno alzò gli occhi.",
  thesaurusWord: "cantavamo",
  thesaurusPick: "canticchiavamo",

  /** What the scenes type. */
  letterText: "Cara scrittrice, caro scrittore,\nqui c'è solo la pagina. Il resto ti aspetta al bordo.",
  formTitle: "## Due cancelletti fanno un titolo\nDue asterischi, ed è **grassetto**; due trattini -- una lineetta; <<così>> le virgolette basse.\n",
  formNote: `Ora seleziono **queste parole** e aggiungo evidenziato e corsivo.\nNota: con ${PALETTE} cerco «callout», e il paragrafo diventa un riquadro.\n> E il segno > all'inizio della riga apre una citazione.`,
  formula: `Con ${PALETTE} e «formula» apro una formula: scrivo il LaTeX e premo Invio.\n`,
  diagramIntro: `Con ${PALETTE} e «Mermaid» arriva un diagramma, e bastano poche righe:\n`,
  diagram: "graph LR\n  A[Idea] --> B[Scaletta]\n  B --> C[Bozza]\n  C --> D[Revisione]",
  splitLine: " questa frase. A sinistra, intanto, resta l'inizio.",
  focusLine: " Ora è acceso tutto il paragrafo, e la riga resta ferma a metà schermo.",
  everyDayLine: " Intanto scrivo, e ogni parola conta per l'obiettivo di oggi.",
  mixName: "Notte di pioggia",

  /** The formatting document of the showcase, already written. */
  formWritten: [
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
  ].join("\n"),
};

const EN: typeof IT = {
  letter: "A letter.md",
  form: "Formatting.md",
  formulas: "Formulas and diagrams.md",
  blocks: "Blocks.md",
  split: "Split view.md",
  focus: "Focus.md",
  synonyms: "Synonyms.md",
  sounds: "Sounds.md",
  everyDay: "A little every day.md",
  characters: "Notes/Characters.md",
  structure: "Notes/Structure.md",
  code: "Notes/word_count.py",

  formSelect: "these words",
  formNoteStart: "Note:",
  blockMoved: "I grab this paragraph",
  blockTarget: "Every paragraph is a block",
  blockToQuote: "With the icon next",
  focusSentence: "This is the sentence I'm on, and you can see it lit.",
  synonymWord: "crawled",
  synonymPick: "crept",
  sharp: "sharp",
  nobodyLookedUp: "Nobody looked up.",
  thesaurusWord: "noise",
  thesaurusPick: "racket",

  letterText: "Dear writer,\nthere is only the page here. Everything else waits at the edges.",
  formTitle: "## Two hashes make a heading\nTwo asterisks, and it's **bold**; two hyphens -- a dash; \"this\" gets curly quotes.\n",
  formNote: `Now I select **these words** and add highlight and italic.\nNote: ${PALETTE} and “callout” turn the paragraph into a box.\n> And a > at the start of a line opens a quote.`,
  formula: `${PALETTE} and “formula” open a formula: I type the LaTeX and press Enter.\n`,
  diagramIntro: `${PALETTE} and “Mermaid” bring a diagram, and a few lines are enough:\n`,
  diagram: "graph LR\n  A[Idea] --> B[Outline]\n  B --> C[Draft]\n  C --> D[Revision]",
  splitLine: " this sentence. On the left, the beginning stays in view.",
  focusLine: " Now the whole paragraph is lit, and the line stays in the middle of the screen.",
  everyDayLine: " Meanwhile I write, and every word counts toward today's goal.",
  mixName: "Rainy night",

  formWritten: [
    "## The Seven O'Clock Tram",
    "",
    "At seven **sharp** the tram pulled away. “Wait!” Marta shouted — and ran.",
    "",
    "> [!tip]",
    "> Note: check the 1958 timetable.",
    "",
    "> Some coincidences are meant to be noted down.",
    "",
    "- [x] Reread the first chapter",
    "- [ ] Find a photo of the tram",
    "",
  ].join("\n"),
};

export const TEXT = DEMO_LANG === "en" ? EN : IT;
