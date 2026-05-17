// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { francAll } from "franc-min";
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
 * Returns the detected SpellcheckLanguage for the given plain text, or null
 * if the text is too short, ambiguous, or not in any supported language.
 */
export function detectWritingLanguage(text: string): SpellcheckLanguage | null {
  const sample = text.trim().slice(0, 600);
  if (sample.length < MIN_TEXT_LENGTH) return null;

  const results = francAll(sample);
  const top = results.find(([code, score]: [string, number]) => SUPPORTED.has(code) && score >= MIN_SCORE);
  if (!top) return null;

  return ISO3_TO_LANG[top[0]] ?? null;
}
