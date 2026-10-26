import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { Schema } from "@tiptap/pm/model";
import { afterEach, describe, expect, it } from "vitest";

import {
  DialogueFocus,
  findDialogueRanges,
  findDialogueRangesInText,
  setDialogueFocusEnabled,
  type WritingLanguage,
} from "./DialogueFocus";

function getDialogueDecorations(editor: Editor): string[] {
  const plugin = editor.state.plugins.find((p) => {
    const state = p.getState(editor.state) as { decorations?: { find?: unknown } } | undefined;
    return typeof state?.decorations?.find === "function";
  });
  if (!plugin) {
    throw new Error("dialogueFocus plugin not found");
  }

  const decorations = plugin.getState(editor.state)?.decorations;
  if (!decorations || typeof decorations.find !== "function") {
    throw new Error("dialogueFocus decorations not available");
  }

  return decorations
    .find()
    .map((decoration: { from: number; to: number }) =>
      editor.state.doc.textBetween(decoration.from, decoration.to, "\n", "\n"),
    );
}

describe("DialogueFocus", () => {
  let editor: Editor | null = null;

  afterEach(() => {
    editor?.destroy();
    editor = null;
  });

  it("highlights quoted dialogue and em-dash dialogue forms", () => {
    editor = new Editor({
      element: document.createElement("div"),
      extensions: [StarterKit, DialogueFocus],
      content: `
        <p>"È un piacere vederti"</p>
        <p>“È un piacere vederti”</p>
        <p>«È un piacere vederti»</p>
        <p>— È un piacere vederti!</p>
        <p>— È un piacere vederti! — disse Giorgio.</p>
      `,
    });

    setDialogueFocusEnabled(editor, true);

    expect(getDialogueDecorations(editor)).toEqual([
      '"È un piacere vederti"',
      "“È un piacere vederti”",
      "«È un piacere vederti»",
      "— È un piacere vederti!",
      "— È un piacere vederti!",
    ]);
  });

  it("resta acceso mentre si scrive, e si spegne solo quando lo spegni", () => {
    editor = new Editor({
      element: document.createElement("div"),
      extensions: [StarterKit, DialogueFocus],
      content: "<p>«Vieni?» chiese Marta.</p>",
    });

    setDialogueFocusEnabled(editor, true);
    editor.commands.insertContentAt(editor.state.doc.content.size - 1, " Nessuno rispose.");
    expect(getDialogueDecorations(editor)).toEqual(["«Vieni?»"]);

    setDialogueFocusEnabled(editor, false);
    editor.commands.insertContentAt(1, "Poi: ");
    expect(getDialogueDecorations(editor)).toEqual([]);
  });

  it("highlights dialogue introduced by ASCII and em dashes after narration", () => {
    editor = new Editor({
      element: document.createElement("div"),
      extensions: [StarterKit, DialogueFocus],
      content: `
        <p>Giorgio disse: - È un piacere vederti! - disse Giorgio.</p>
        <p>Giorgio disse: — È un piacere vederti! — disse Giorgio.</p>
      `,
    });

    setDialogueFocusEnabled(editor, true);

    expect(getDialogueDecorations(editor)).toEqual([
      "- È un piacere vederti!",
      "— È un piacere vederti!",
    ]);
  });

  it("highlights colon-led dialogue only when the writing language matches", () => {
    editor = new Editor({
      element: document.createElement("div"),
      extensions: [
        StarterKit,
        DialogueFocus.configure({
          getWritingLanguage: () => "it",
        }),
      ],
      content: `<p>Giorgio disse: È un piacere vederti.</p>`,
    });

    setDialogueFocusEnabled(editor, true);

    expect(getDialogueDecorations(editor)).toEqual([
      "È un piacere vederti.",
    ]);
  });

  it("highlights language-specific reporting verbs in English and Spanish", () => {
    editor = new Editor({
      element: document.createElement("div"),
      extensions: [
        StarterKit,
        DialogueFocus.configure({
          getWritingLanguage: () => "en",
        }),
      ],
      content: `<p>He muttered: Hello there.</p>`,
    });

    setDialogueFocusEnabled(editor, true);

    expect(getDialogueDecorations(editor)).toEqual([
      "Hello there.",
    ]);

    editor.destroy();
    editor = new Editor({
      element: document.createElement("div"),
      extensions: [
        StarterKit,
        DialogueFocus.configure({
          getWritingLanguage: () => "es",
        }),
      ],
      content: `<p>Ella suspiró: Hola.</p>`,
    });

    setDialogueFocusEnabled(editor, true);

    expect(getDialogueDecorations(editor)).toEqual([
      "Hola.",
    ]);
  });
});

/** The highlighted stretches of one paragraph, as text. */
function dialogue(text: string, language: WritingLanguage = "disabled"): string[] {
  return findDialogueRangesInText(text, language).map(({ from, to }) => text.slice(from, to));
}

const NBSP = " ";
const EM = "—";
const EN = "–";

describe("dialogue detection: Italian", () => {
  it("guillemets and double quotes", () => {
    expect(dialogue("«Ciao» disse Marco.", "it")).toEqual(["«Ciao»"]);
    expect(dialogue("“Ciao,” disse. “Come stai?”", "it")).toEqual(["“Ciao,”", "“Come stai?”"]);
    expect(dialogue('"Ciao" disse.', "it")).toEqual(['"Ciao"']);
  });

  it("dash turns, with the narrator's aside between dashes left out", () => {
    expect(dialogue(`${EM} Ciao ${EM} disse Marco. ${EM} Come stai?`, "it")).toEqual([`${EM} Ciao`, "Come stai?"]);
    expect(dialogue(`${EN} Ciao ${EN} disse Marco.`, "it")).toEqual([`${EN} Ciao`]);
    expect(dialogue("- Ciao - disse lui.", "it")).toEqual(["- Ciao"]);
  });

  it("a turn opened after a colon or after a full stop", () => {
    expect(dialogue(`Giorgio disse: ${EM} Vieni qui!`, "it")).toEqual([`${EM} Vieni qui!`]);
    expect(dialogue(`Marco si voltò. ${EM} Ciao ${EM} disse.`, "it")).toEqual([`${EM} Ciao`]);
  });

  it("an attribution after a comma ends the turn", () => {
    expect(dialogue(`${EM} Sì, rispose lei.`, "it")).toEqual([`${EM} Sì,`]);
    // The writing language follows the spellchecker, which may be set to another one.
    expect(dialogue(`${EM} Sì, rispose lei.`, "en")).toEqual([`${EM} Sì,`]);
  });

  it("dashes inside the narration are asides, not speech", () => {
    expect(dialogue(`Marco ${EM} che non dormiva ${EM} si alzò.`, "it")).toEqual([]);
    expect(dialogue(`Marco ${EN} che non dormiva ${EN} si alzò.`, "it")).toEqual([]);
    expect(dialogue("Era una giornata - forse - strana.", "it")).toEqual([]);
    expect(dialogue(`Era tardi. ${EM} pensò ${EM} troppo tardi.`, "it")).toEqual([]);
  });

  it("apostrophes inside single quotes don't close them", () => {
    expect(dialogue("‘Dov’è finito?’ chiese.", "it")).toEqual(["‘Dov’è finito?’"]);
    expect(dialogue("L'altro giorno è arrivato l'ultimo treno.", "it")).toEqual([]);
  });

  it("speech after a reporting verb and a colon, without marks", () => {
    expect(dialogue("Poi disse: Vieni subito.", "it")).toEqual(["Vieni subito."]);
  });

  it("an unclosed quote runs to the end of the paragraph", () => {
    expect(dialogue("Disse «Ciao, come", "it")).toEqual(["«Ciao, come"]);
  });
});

describe("dialogue detection: English", () => {
  it("American and British quotes, apostrophes included", () => {
    expect(dialogue("“Wait,” he said, “don’t go.”", "en")).toEqual(["“Wait,”", "“don’t go.”"]);
    expect(dialogue("‘I don’t know,’ she said.", "en")).toEqual(["‘I don’t know,’"]);
    expect(dialogue("'I don't know,' she said.", "en")).toEqual(["'I don't know,'"]);
    expect(dialogue("It's John's book.", "en")).toEqual([]);
  });
});

describe("dialogue detection: French", () => {
  it("guillemets with no-break spaces, and dash turns with a bare attribution", () => {
    expect(dialogue(`«${NBSP}Bonjour${NBSP}», dit-il.`, "fr")).toEqual([`«${NBSP}Bonjour${NBSP}»`]);
    expect(dialogue(`${EM} Oui, répondit-elle.`, "fr")).toEqual([`${EM} Oui,`]);
  });
});

describe("dialogue detection: Spanish", () => {
  it("the raya hugs the words, and the aside closes right after its last one", () => {
    expect(dialogue(`${EM}Hola ${EM}dijo Juan${EM}. ¿Qué tal?`, "es")).toEqual([`${EM}Hola`, "¿Qué tal?"]);
    expect(dialogue(`${EM}Hola ${EM}dijo Juan.`, "es")).toEqual([`${EM}Hola`]);
  });

  it("a dash glued to the word before it is a broken-off word", () => {
    expect(dialogue(`${EM}Ehm${EM} no lo sé.`, "es")).toEqual([`${EM}Ehm${EM} no lo sé.`]);
  });
});

describe("dialogue detection: German", () => {
  it("low-high quotes, inward chevrons and Swiss guillemets", () => {
    expect(dialogue("„Hallo“, sagte er. „Wie geht’s?“", "de")).toEqual(["„Hallo“", "„Wie geht’s?“"]);
    expect(dialogue("»Hallo«, sagte er.", "de")).toEqual(["»Hallo«"]);
    expect(dialogue("«Grüezi», sagte sie.", "de")).toEqual(["«Grüezi»"]);
  });
});

describe("dialogue detection: Portuguese", () => {
  it("travessão turns", () => {
    expect(dialogue(`${EM} Olá ${EM} disse ele.`, "pt")).toEqual([`${EM} Olá`]);
  });
});

describe("dialogue detection in a document", () => {
  const schema = new Schema({
    nodes: {
      doc: { content: "block+" },
      paragraph: { group: "block", content: "inline*" },
      text: { group: "inline" },
    },
    marks: { em: {} },
  });
  const p = (...content: ReturnType<typeof schema.text>[]) => schema.node("paragraph", null, content);
  const highlighted = (doc: ReturnType<typeof schema.node>, language: WritingLanguage = "it") =>
    findDialogueRanges(doc, language).map(({ from, to }) => doc.textBetween(from, to));

  it("a quote with italics inside is still one quote", () => {
    const doc = schema.node("doc", null, [
      p(schema.text("«Hai letto "), schema.text("Guerra e pace", [schema.mark("em")]), schema.text("?» chiese.")),
    ]);
    expect(highlighted(doc)).toEqual(["«Hai letto Guerra e pace?»"]);
  });

  it("a speech running over several paragraphs, reopened at each one", () => {
    const doc = schema.node("doc", null, [
      p(schema.text("Narrazione.")),
      p(schema.text("“First part of a long speech.")),
      p(schema.text("“And its end.”")),
    ]);
    expect(highlighted(doc, "en")).toEqual(["“First part of a long speech.", "“And its end.”"]);
  });
});
