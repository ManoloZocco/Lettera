import DOMPurify from 'dompurify';

const config = {
  ALLOWED_TAGS: [
    // Block elements
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'p', 'a', 'ul', 'ol',
    'nl', 'li', 'b', 'i', 'strong', 'em', 'strike', 'code', 'hr', 'br', 'div',
    'pre', 'span',
    // Inline formatting extensions (TipTap)
    'mark',                                    // Highlight extension
    'sup', 'sub',                              // Superscript / Subscript / Footnote
    'u',                                       // Underline extension
    's', 'del',                               // Strike extension aliases
    // TaskList extension
    'input', 'label',
    // Table extension
    'table', 'thead', 'caption', 'tbody', 'tr', 'th', 'td',
    'colgroup', 'col',                         // Table column resize
    // Image extension
    'img', 'figure', 'figcaption',
  ],
  ALLOWED_ATTR: [
    'href', 'name', 'target', 'src', 'alt', 'title', 'class', 'style',
    // Lettera custom data attributes
    'data-type', 'data-key', 'data-callout-type', 'data-footnote-ref', 'data-footnote-id',
    'data-footnote-content', 'data-width', 'data-width-preset', 'data-caption',
    'data-relative-src', 'data-placeholder', 'data-ph-width', 'data-ph-height',
    // OrderedList: the number it starts from
    'start',
    // TaskList checkbox state
    'type', 'checked', 'data-checked',
    // Table cells
    'colspan', 'rowspan', 'colwidth',
    // Table appearance: borderStyle is the only remaining discrete data
    // attribute (padding/lineHeight/borderColor/borderWidth/align/valign
    // travel as CSS custom properties inside the already-allowed `style` attr)
    'data-border-style',
    // TextAlign extension
    'data-text-align',
    // Color extension
    'data-color',
    // CodeBlock language
    'data-language',
  ],
};

export function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html, config) as string;
}
