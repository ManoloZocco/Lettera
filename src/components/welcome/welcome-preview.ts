/**
 * Pure helpers for the first-run Welcome window's live preview sheet.
 *
 * The preview is a `contentEditable` surface whose markup is injected once
 * (see `WelcomeWindow.tsx`) so React never reconciles away what the user
 * types. Everything here is string/number work — no DOM, no React — so the
 * behaviour is testable in isolation.
 */

/** Words per minute used for the preview's reading-time estimate. */
export const READING_WPM = 200;

/**
 * Escape a string for safe interpolation into the preview's HTML.
 *
 * Preview copy comes from i18n, and community locales are loaded from disk
 * (see `useCommunityLocales`), so translated strings are not fully trusted
 * markup — always escape before building the sheet's `innerHTML`.
 */
export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface PreviewCounts {
  words: number;
  characters: number;
  /** Reading time in minutes, floored at 1 for any non-empty text. */
  minutes: number;
}

/** Word / character / reading-time counts for the preview's mini status bar. */
export function countPreview(text: string): PreviewCounts {
  const normalized = text.replace(/\s+/g, " ").trim();
  const words = normalized === "" ? 0 : normalized.split(" ").length;
  return {
    words,
    characters: text.replace(/\s/g, "").length,
    minutes: words === 0 ? 0 : Math.max(1, Math.round(words / READING_WPM)),
  };
}

/** The translated strings the preview sheet is built from. */
export interface PreviewCopy {
  title: string;
  lead: string;
  leadEmphasis: string;
  body: string;
  /** Quoted speech — the part Dialogue Focus keeps lit. */
  dialogueQuote: string;
  /** Narrative tail after the quote — the part Dialogue Focus dims. */
  dialogueTail: string;
  quote: string;
  quoteAuthor: string;
  listIntro: string;
  listItems: string[];
  closing: string;
}

/**
 * Build the preview sheet's markup.
 *
 * Class names are styled by `welcome.css` rather than the editor's `.tiptap`
 * rules: the sheet is a mock of the editor, not an instance of it, so it
 * stays readable even if the real editor styles move.
 *
 * Two hooks exist for the writing-mode demos on the "modes" step:
 * `wc-block--active` marks the block that stands in for the one holding the
 * caret (Focus, Typewriter), and `wc-dialogue` marks quoted speech the way
 * the DialogueFocus extension decorates it in the real editor.
 */
export function buildPreviewHtml(copy: PreviewCopy): string {
  const items = copy.listItems
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join("");

  return [
    `<h1>${escapeHtml(copy.title)}</h1>`,
    `<p>${escapeHtml(copy.lead)} <strong>${escapeHtml(copy.leadEmphasis)}</strong></p>`,
    `<p class="wc-block--active">${escapeHtml(copy.body)}</p>`,
    `<p><span class="wc-dialogue">${escapeHtml(copy.dialogueQuote)}</span> ${escapeHtml(copy.dialogueTail)}</p>`,
    `<blockquote><p>${escapeHtml(copy.quote)}</p><cite>${escapeHtml(copy.quoteAuthor)}</cite></blockquote>`,
    `<p>${escapeHtml(copy.listIntro)}</p>`,
    `<ul>${items}</ul>`,
    `<p><em>${escapeHtml(copy.closing)}</em></p>`,
  ].join("");
}
