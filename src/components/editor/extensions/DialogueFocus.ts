import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

/**
 * Dialogue Focus extension for TipTap.
 *
 * Scans the document for quoted text (dialogue) patterns and adds
 * inline decorations with class `dialogue-text` to highlight them.
 *
 * When the `enabled` storage flag is true, the CSS class `.dialogue-focus`
 * on the container will dim everything except `.dialogue-text` spans.
 */

const DIALOGUE_FOCUS_KEY = new PluginKey("dialogueFocus");

export type WritingLanguage = "disabled" | "it" | "en" | "fr" | "es" | "de" | "pt";

export interface DialogueFocusOptions {
  /** Live getter for the current writing language. */
  getWritingLanguage: () => WritingLanguage;
}

const REPORTING_VERBS: Record<Exclude<WritingLanguage, "disabled">, string[]> = {
  it: [
    "disse",
    "rispose",
    "chiese",
    "replicò",
    "sussurrò",
    "mormorò",
    "sospirò",
    "aggiunse",
    "continuò",
    "osservò",
    "gridò",
    "domandò",
    "esclamò",
    "proseguì",
    "raccontò",
    "chiamò",
  ],
  en: [
    "said",
    "replied",
    "asked",
    "answered",
    "whispered",
    "murmured",
    "sighed",
    "muttered",
    "told",
    "added",
    "continued",
    "noted",
    "shouted",
    "cried",
    "called",
  ],
  fr: [
    "dit",
    "répondit",
    "demanda",
    "ajouta",
    "murmura",
    "chuchota",
    "soupira",
    "cria",
    "reprit",
    "observa",
  ],
  es: [
    "dijo",
    "respondió",
    "preguntó",
    "contestó",
    "añadió",
    "susurró",
    "murmuró",
    "suspiró",
    "gritó",
    "exclamó",
    "afirmó",
  ],
  de: [
    "sagte",
    "antwortete",
    "fragte",
    "erwiderte",
    "flüsterte",
    "murmelte",
    "hauchte",
    "rief",
    "fügte",
    "meinte",
  ],
  pt: [
    "disse",
    "respondeu",
    "perguntou",
    "retrucou",
    "acrescentou",
    "sussurrou",
    "murmurou",
    "suspirou",
    "gritou",
    "exclamou",
  ],
};

const ALL_REPORTING_VERBS = new Set(
  Object.values(REPORTING_VERBS).flat(),
);

/**
 * Regex patterns for dialogue delimiters.
 * We match content between:
 *   - Straight double quotes  "..."
 *   - Guillemets              «...»
 *   - Smart double quotes     \u201C...\u201D
 *   - Smart single quotes     \u2018...\u2019
 *   - Dash-led dialogue turns  — ... / - ... (optionally ending before an attribution)
 *
 * Each regex is non-greedy and allows multiline (no newline check needed
 * because ProseMirror text nodes don't cross block boundaries).
 */
const DIALOGUE_PATTERNS: RegExp[] = [
  /"[^"]+"/g,
  /\u00AB[^\u00BB]+\u00BB/g, // «...»
  /\u201C[^\u201D]+\u201D/g, // “...”
  /\u2018[^\u2019]+\u2019/g, // ‘...’
];

// Dash-led dialogue turns can appear at the start of a paragraph or right
// after narration punctuation such as a colon, and may be followed by a
// closing dash before attribution (for example: Giorgio disse: — Ciao! —...).
const DASH_DIALOGUE_PATTERN =
  /(?:(?<=^)|(?<=[\s:;.!?…]))([-\u2014])\s*([\s\S]*?)(?=(?:\s+[-\u2014]\s+)|$)/gu;

function normalizeWritingLanguage(language: string): Exclude<WritingLanguage, "disabled"> | null {
  if (!language || language === "disabled") return null;
  const base = language.toLowerCase().split("-")[0];
  if (!base) return null;
  return base in REPORTING_VERBS ? (base as Exclude<WritingLanguage, "disabled">) : null;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function createLanguageDialoguePattern(language: Exclude<WritingLanguage, "disabled">): RegExp | null {
  const verbs = REPORTING_VERBS[language];
  if (!verbs.length) return null;

  const alternation = verbs.map(escapeRegExp).join("|");
  return new RegExp(
    `(?<![\\p{L}\\p{N}])(?:${alternation})(?![\\p{L}\\p{N}])\\s*:\\s*([\\p{L}\\p{N}][^\\n]*?[.!?…])(?=(?:\\s+[-\\u2014]\\s+)|$)`,
    "giu",
  );
}

function addRange(ranges: { from: number; to: number }[], from: number, to: number) {
  if (to <= from) return;
  ranges.push({ from, to });
}

function mergeRanges(ranges: { from: number; to: number }[]) {
  if (ranges.length <= 1) return ranges;

  const sorted = [...ranges].sort((a, b) => a.from - b.from || a.to - b.to);
  const first = sorted[0];
  if (!first) return [];
  const merged: { from: number; to: number }[] = [{ ...first }];

  for (let i = 1; i < sorted.length; i++) {
    const current = sorted[i];
    const last = merged[merged.length - 1];
    if (!current || !last) continue;
    if (current.from <= last.to) {
      last.to = Math.max(last.to, current.to);
    } else {
      merged.push({ ...current });
    }
  }

  return merged;
}

function findStructuralDialogueRanges(
  doc: import("@tiptap/pm/model").Node,
): { from: number; to: number }[] {
  const ranges: { from: number; to: number }[] = [];

  doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;

    const text = node.text;

    for (const pattern of DIALOGUE_PATTERNS) {
      pattern.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(text)) !== null) {
        addRange(ranges, pos + match.index, pos + match.index + match[0].length);
      }
    }

    DASH_DIALOGUE_PATTERN.lastIndex = 0;
    let dashMatch: RegExpExecArray | null;
    while ((dashMatch = DASH_DIALOGUE_PATTERN.exec(text)) !== null) {
      const matchText = dashMatch[2];
      if (!matchText) continue;
      const firstWord = matchText.trimStart().match(/^[\p{L}'’]+/u)?.[0].toLowerCase();
      if (firstWord && ALL_REPORTING_VERBS.has(firstWord)) {
        continue;
      }

      addRange(ranges, pos + dashMatch.index, pos + dashMatch.index + dashMatch[0].length);
    }
  });

  return mergeRanges(ranges);
}

function findLanguageAwareDialogueRanges(
  doc: import("@tiptap/pm/model").Node,
  language: WritingLanguage,
): { from: number; to: number }[] {
  const normalized = normalizeWritingLanguage(language);
  const pattern = normalized ? createLanguageDialoguePattern(normalized) : null;
  if (!pattern) return [];

  const ranges: { from: number; to: number }[] = [];

  doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;

    const text = node.text;
    pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(text)) !== null) {
      const capture = match[1];
      if (!capture) continue;
      const from = pos + match.index + match[0].length - capture.length;
      const to = from + capture.length;
      addRange(ranges, from, to);
    }
  });

  return mergeRanges(ranges);
}

function findDialogueRanges(
  doc: import("@tiptap/pm/model").Node,
  writingLanguage: WritingLanguage,
): { from: number; to: number }[] {
  const structuralRanges = findStructuralDialogueRanges(doc);
  const languageAwareRanges = findLanguageAwareDialogueRanges(doc, writingLanguage);
  return mergeRanges([...structuralRanges, ...languageAwareRanges]);
}

function buildDecorations(
  doc: import("@tiptap/pm/model").Node,
  enabled: boolean,
  writingLanguage: WritingLanguage,
): DecorationSet {
  if (!enabled) return DecorationSet.empty;

  const ranges = findDialogueRanges(doc, writingLanguage);
  const decorations = ranges.map(({ from, to }) =>
    Decoration.inline(from, to, { class: "dialogue-text" }),
  );

  return DecorationSet.create(doc, decorations);
}

export const DialogueFocus = Extension.create<DialogueFocusOptions>({
  name: "dialogueFocus",

  addOptions() {
    return {
      getWritingLanguage: () => "disabled" as WritingLanguage,
    };
  },

  addStorage() {
    return {
      enabled: false,
    };
  },

  addProseMirrorPlugins() {
    const { storage } = this;
    const getWritingLanguage = this.options.getWritingLanguage;

    return [
      new Plugin({
        key: DIALOGUE_FOCUS_KEY,
        state: {
          init(_, { doc }) {
            return buildDecorations(doc, storage.enabled, getWritingLanguage());
          },
          apply(tr, oldSet) {
            const meta = tr.getMeta(DIALOGUE_FOCUS_KEY);
            if (meta !== undefined) {
              return buildDecorations(tr.doc, meta.enabled, getWritingLanguage());
            }

            if (tr.docChanged) {
              return buildDecorations(tr.doc, storage.enabled, getWritingLanguage());
            }

            return oldSet;
          },
        },
        props: {
          decorations(state) {
            return DIALOGUE_FOCUS_KEY.getState(state) as DecorationSet;
          },
        },
      }),
    ];
  },
});

/** Helper to toggle dialogue focus from outside the editor */
export function setDialogueFocusEnabled(
  editor: import("@tiptap/core").Editor,
  enabled: boolean,
) {
  const ext = editor.extensionManager.extensions.find(
    (e) => e.name === "dialogueFocus",
  );
  if (ext) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (ext.storage as any).enabled = enabled;
  }
  editor.view.dispatch(
    editor.state.tr.setMeta(DIALOGUE_FOCUS_KEY, { enabled }),
  );
}
