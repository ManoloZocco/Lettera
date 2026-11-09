import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { SpellcheckLanguage } from "@/stores/app-store";

// ISO 639-3 → app language code (must mirror SpellcheckLanguage options)
const ISO3_TO_LANG: Record<string, SpellcheckLanguage> = {
  ita: "it",
  eng: "en",
  fra: "fr",
  spa: "es",
  deu: "de",
  por: "pt",
};

const SUPPORTED = new Set(Object.keys(ISO3_TO_LANG));

// Minimum score (0–1) the best supported language must reach.
// franc normalises so the top overall result is always 1.0; a supported
// language scoring ≥ 0.5 means it is competitive with the winner.
const MIN_SCORE = 0.5;

// At least this many characters before running detection — shorter texts
// produce unreliable n-gram distributions.
const MIN_TEXT_LENGTH = 100;

// Detection reads this many characters from the start of the text.
const SAMPLE_LENGTH = 600;

// Suppress auto-detection for 30 minutes after a manual language pick.
const MANUAL_OVERRIDE_MS = 30 * 60 * 1000;

let manualOverrideUntil = 0;

export function markManualLanguageOverride(): void {
  manualOverrideUntil = Date.now() + MANUAL_OVERRIDE_MS;
}

export function isManualLanguageOverrideActive(): boolean {
  return Date.now() < manualOverrideUntil;
}

/**
 * The start of a document, enough text for {@link detectWritingLanguage}
 * without serialising a long document on every check. Positions also count
 * block boundaries, hence the room to spare.
 */
export function documentSample(doc: ProseMirrorNode): string {
  return doc.textBetween(0, Math.min(doc.content.size, SAMPLE_LENGTH * 4), "\n\n");
}

/**
 * Resolves to the detected SpellcheckLanguage for the given plain text, or
 * null if the text is too short, ambiguous, or not in any supported language.
 * franc's trigram tables (~100 KB) load on the first call that needs them,
 * not with the app.
 */
export async function detectWritingLanguage(text: string): Promise<SpellcheckLanguage | null> {
  const sample = text.trim().slice(0, SAMPLE_LENGTH);
  if (sample.length < MIN_TEXT_LENGTH) return null;

  const { francAll } = await import("franc-min");
  const results = francAll(sample);
  const top = results.find(([code, score]: [string, number]) => SUPPORTED.has(code) && score >= MIN_SCORE);
  if (!top) return null;

  return ISO3_TO_LANG[top[0]] ?? null;
}
