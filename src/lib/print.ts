import type { Editor } from "@tiptap/react";
import {
  documentContentCss,
  lineSpacingToNumber,
  marginsToCss,
  type PdfExportDefaults,
} from "./export";
import { sanitizeHtml } from "./sanitize";
import { useAppStore } from "@/stores/app-store";

const ROOT_ID = "lettera-print-root";
const STYLE_ID = "lettera-print-style";

/**
 * The stylesheet that, on paper only, hides the app and shows the copy of the
 * document. On screen the copy stays hidden.
 */
export function printCss(defaults: PdfExportDefaults): string {
  const root = `#${ROOT_ID}`;
  return `
    ${root} { display: none; }
    @media print {
      @page { margin: ${marginsToCss(defaults.margins)}; }
      html, body {
        height: auto !important;
        min-height: 0 !important;
        overflow: visible !important;
        background: #fff !important;
      }
      body > *:not(${root}) { display: none !important; }
      ${root} {
        display: block;
        font-family: 'Literata', Georgia, serif;
        font-size: ${defaults.fontSizePt}pt;
        line-height: ${lineSpacingToNumber(defaults.lineSpacing)};
        color: #1a1a1a;
        background: #fff;
      }
      ${root} p { margin: 0 0 0.8em; }
      ${root} ul { list-style: disc; padding-left: 1.5em; margin: 0 0 0.8em; }
      ${root} ol { list-style: decimal; padding-left: 1.5em; margin: 0 0 0.8em; }
      ${root} ul[data-type="taskList"] { list-style: none; padding-left: 0; }
      ${root} li > p { margin: 0; }
      ${root} h1, ${root} h2, ${root} h3 { break-after: avoid; }
      ${root} img, ${root} tr, ${root} pre, ${root} blockquote { break-inside: avoid; }
      ${documentContentCss(root)}
      ${root} > :first-child { margin-top: 0; }
    }
  `;
}

function ensureElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  id: string,
  parent: HTMLElement,
): HTMLElementTagNameMap[K] {
  const existing = document.getElementById(id);
  if (existing) return existing as HTMLElementTagNameMap[K];
  const el = document.createElement(tag);
  el.id = id;
  parent.appendChild(el);
  return el;
}

/**
 * Opens the system print dialog for the document in `editor`.
 *
 * WKWebView ignores `print()` called on an iframe, so the document is printed
 * from the app window itself: a hidden copy is appended to `<body>` and a
 * print stylesheet shows only that copy. The copy is left in place (hidden on
 * screen) because macOS renders the preview lazily while the print panel is
 * open; the next print replaces it.
 */
export function printDocument(editor: Editor, defaults: PdfExportDefaults): void {
  ensureElement("style", STYLE_ID, document.head).textContent = printCss(defaults);
  const root = ensureElement("div", ROOT_ID, document.body);
  root.setAttribute("aria-hidden", "true");
  root.innerHTML = sanitizeHtml(editor.getHTML());

  window.print();
}

/** Prints `editor` with the page settings chosen for PDF export. */
export function printCurrentDocument(editor: Editor): void {
  const { settings } = useAppStore.getState();
  printDocument(editor, {
    margins: settings.exportPdfMargins,
    fontSizePt: settings.exportPdfFontSizePt,
    lineSpacing: settings.exportPdfLineSpacing,
  });
}
