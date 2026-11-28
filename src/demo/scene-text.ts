/**
 * The words the scenes need in each language of the demo: where their
 * documents live, the sentences of the story they look for and what they
 * type. The app's own labels come from its translations instead (i18n).
 */
import { DEMO_LANG } from "./lang";

const IT = {
  scratch: "Prove",
  letter: "Una lettera.md",
  form: "Forma.md",
  formulas: "Formule e diagrammi.md",
  characters: "Appunti/Personaggi.md",
  structure: "Appunti/Struttura.md",
  code: "Appunti/conta_parole.py",

  /** Sentences of the story the scenes point at. */
  sharp: "in punto",
  noteStart: "Nota: controllare",
  nobodyLookedUp: "Nessuno alzò gli occhi.",
  /** The word the thesaurus scenes look up, and the synonym they pick. */
  thesaurusWord: "cantavamo",
  thesaurusPick: "canticchiavamo",
  doYouPlay: "Lei suona?",
  viaDeiMille: "Alla fermata di via dei Mille",
  iUsedTo: "Una volta",

  /** What the scenes type. */
  letterText: "Cara scrittrice, caro scrittore,\nqui c'è solo la pagina. Il resto ti aspetta al bordo.",
  formTitle: "## Il tram delle sette\nAlle sette **in punto** il tram partì. <<Aspetti!>> gridò Marta -- e corse.\n",
  formNote: "Nota: controllare l'orario del 1958.\n> Certe coincidenze vanno annotate.",
  formula: "Il ritardo del tram, se la linea è lunga d e il tram va a velocità v:\n",
  diagramIntro: "Le fermate del racconto:\n",
  diagram: "graph LR\n  A[Lunedì] --> B[La fermata]\n  B --> C[Marta]\n  C --> D[Il ritorno]",
  splitLine: " Il tram ripartì senza di lei, e per la prima volta non le dispiacque.",
  focusLine: " Fuori, la città si svegliava piano.",
  everyDayLine: " Il giorno dopo, Marta comprò un quaderno nuovo.",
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
  scratch: "Drafts",
  letter: "A letter.md",
  form: "Formatting.md",
  formulas: "Formulas and diagrams.md",
  characters: "Notes/Characters.md",
  structure: "Notes/Structure.md",
  code: "Notes/word_count.py",

  sharp: "sharp",
  noteStart: "Note: check",
  nobodyLookedUp: "Nobody looked up.",
  thesaurusWord: "noise",
  thesaurusPick: "racket",
  doYouPlay: "Do you play?",
  viaDeiMille: "At the Via dei Mille stop",
  iUsedTo: "I used to",

  letterText: "Dear writer,\nthere is only the page here. Everything else waits at the edges.",
  formTitle: "## The Seven O'Clock Tram\nAt seven **sharp** the tram pulled away. \"Wait!\" Marta shouted -- and ran.\n",
  formNote: "Note: check the 1958 timetable.\n> Some coincidences are meant to be noted down.",
  formula: "How late the tram is, when the line is d long and the tram's speed is v:\n",
  diagramIntro: "The stops in the story:\n",
  diagram: "graph LR\n  A[Monday] --> B[The Stop]\n  B --> C[Marta]\n  C --> D[The Return]",
  splitLine: " The tram left without her, and for the first time she didn't mind.",
  focusLine: " Outside, the city was slowly waking up.",
  everyDayLine: " The next day, Marta bought a new notebook.",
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
