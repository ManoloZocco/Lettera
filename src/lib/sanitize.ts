import DOMPurify from 'dompurify';

const config = {
  ALLOWED_TAGS: [
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'p', 'a', 'ul', 'ol',
    'nl', 'li', 'b', 'i', 'strong', 'em', 'strike', 'code', 'hr', 'br', 'div',
    'table', 'thead', 'caption', 'tbody', 'tr', 'th', 'td', 'pre', 'img', 'span'
  ],
  ALLOWED_ATTR: [
    'href', 'name', 'target', 'src', 'alt', 'title', 'class', 'style',
    'data-type', 'data-callout-type', 'data-footnote-ref', 'data-footnote-id',
    'data-footnote-content', 'data-width', 'data-width-preset', 'data-caption',
    'data-relative-src'
  ],
};

export function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html, config) as string;
}
