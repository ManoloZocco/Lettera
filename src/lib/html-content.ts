/** Markup that carries content even when the document holds no text. */
const NON_TEXT_CONTENT = /<(img|table|hr|iframe|video|audio|pre|blockquote)\b/i;

/**
 * Whether a stored document body holds nothing worth keeping or parsing.
 *
 * "Nothing" means no text *and* no media: an image-only or table-only document
 * has no characters but is very much content, so it never counts as blank.
 */
export function isBlankHtml(content: string): boolean {
  if (content.startsWith("__IMAGE__:")) return false;
  if (NON_TEXT_CONTENT.test(content)) return false;
  return content.replace(/<[^>]*>/g, "").replace(/&nbsp;/gi, " ").trim() === "";
}

/**
 * Escapes text for use inside HTML, in element content or in a quoted
 * attribute value alike.
 */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
