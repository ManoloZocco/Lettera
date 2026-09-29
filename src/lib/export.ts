import type { Editor } from "@tiptap/react";
import type { DocxStyle, ExportPdfLineSpacing, PdfMargins } from "@/stores/app-store";
import { useAppStore } from "@/stores/app-store";
import type { DocNode, DocumentExportOptions } from "./export-document";
import { loadExportImages } from "./export-images";

export interface PdfExportDefaults {
  margins: PdfMargins;
  fontSizePt: number; // 10-14
  lineSpacing: ExportPdfLineSpacing;
}

function marginsToCss(margins: PdfMargins): string {
  switch (margins) {
    case "narrow":
      return "0.7in";
    case "wide":
      return "1.3in";
    case "normal":
    default:
      return "1in";
  }
}

function lineSpacingToNumber(lineSpacing: ExportPdfLineSpacing): number {
  switch (lineSpacing) {
    case "single":
      return 1;
    case "double":
      return 2;
    case "onePointFive":
    default:
      return 1.5;
  }
}

// --- HTML Export ---

export function exportHtml(editor: Editor, title: string, pdfDefaults?: PdfExportDefaults): string {
  const marginCss = pdfDefaults ? marginsToCss(pdfDefaults.margins) : "1in";
  const lineSpacing = pdfDefaults ? lineSpacingToNumber(pdfDefaults.lineSpacing) : 1.7;
  const printCss = pdfDefaults
    ? `
    @page { margin: ${marginCss}; }
    @media print {
      body {
        margin: 0 !important;
        padding: 0 !important;
        max-width: none !important;
        font-size: ${pdfDefaults.fontSizePt}pt !important;
        line-height: ${lineSpacing} !important;
        color: #1a1a1a !important;
      }
    }
  `
    : "";

  const html = editor.getHTML();
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <style>
    body {
      font-family: 'Literata', Georgia, serif;
      max-width: 65ch;
      margin: 2rem auto;
      padding: 0 1rem;
      line-height: 1.7;
      color: #1a1a1a;
    }
    h1 { font-size: 2rem; font-weight: 700; margin-top: 2.5rem; }
    h2 { font-size: 1.5rem; font-weight: 600; margin-top: 2rem; }
    h3 { font-size: 1.25rem; font-weight: 600; margin-top: 1.5rem; }
    blockquote { border-left: 3px solid #e5e7eb; padding-left: 1rem; color: #6b7280; font-style: italic; }
    code { background: #f5f5f5; padding: 0.15em 0.35em; border-radius: 4px; font-family: 'JetBrains Mono', monospace; font-size: 0.85em; }
    pre { background: #f5f5f5; padding: 1rem; border-radius: 8px; overflow-x: auto; }
    pre code { background: none; padding: 0; }
    table { border-collapse: collapse; width: 100%; margin: 1.5rem 0; }
    td, th {
      border: var(--table-border-width, 1px) solid var(--table-border-color, #e5e7eb);
      padding: var(--table-padding, 0.5rem);
      text-align: var(--table-align, left);
      vertical-align: var(--table-valign, top);
    }
    th { background: #f5f5f5; font-weight: 600; }
    td > *, th > * { margin: 0; line-height: var(--table-line-height, 1.4); }
    table[data-border-style="horizontal"] td, table[data-border-style="horizontal"] th { border-left: none; border-right: none; }
    table[data-border-style="none"] td, table[data-border-style="none"] th { border: none; }
    img { max-width: 100%; height: auto; border-radius: 6px; }
    mark { background-color: rgba(255, 213, 79, 0.4); border-radius: 2px; padding: 0.05em 0.1em; }
    hr { border: none; border-top: 1px solid #e5e7eb; margin: 2rem 0; }
    a { color: #3b82f6; }
    ${printCss}
  </style>
</head>
<body>
${html}
</body>
</html>`;
}

// --- PDF Export (via browser print) ---

export async function exportPdf(editor: Editor, title: string, pdfDefaults?: PdfExportDefaults): Promise<void> {
  const htmlContent = exportHtml(editor, title, pdfDefaults);

  // Create a hidden iframe for printing
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "none";
  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!iframeDoc) {
    document.body.removeChild(iframe);
    throw new Error("Could not access iframe document");
  }

  iframeDoc.open();
  iframeDoc.write(htmlContent);
  iframeDoc.close();

  // Wait for content to load then print
  await new Promise<void>((resolve) => {
    let printed = false;
    const doPrint = () => {
      if (printed) return;
      printed = true;
      clearTimeout(fallbackTimer);
      iframe.contentWindow?.print();
      setTimeout(() => {
        document.body.removeChild(iframe);
        resolve();
      }, 1000);
    };
    iframe.onload = doPrint;
    // Fallback if onload doesn't fire
    const fallbackTimer = setTimeout(doPrint, 500);
  });
}

// --- DOCX / ODT Export ---

/** Options shared by the single-document DOCX and ODT exports. */
function documentOptions(title: string, style: DocxStyle): DocumentExportOptions {
  const state = useAppStore.getState();
  return {
    title,
    style,
    language: state.settings.spellcheckLanguage,
    variables: state.projectManifest?.compileConfig?.variables ?? {},
  };
}

export async function exportDocx(
  editor: Editor,
  title: string,
  style: DocxStyle = "classic",
): Promise<Uint8Array> {
  const json = editor.getJSON() as DocNode;
  const { buildDocx } = await import("./export-docx");
  const images = await loadExportImages(json);
  return buildDocx(json, { ...documentOptions(title, style), images });
}

export async function exportOdt(
  editor: Editor,
  title: string,
  style: DocxStyle = "classic",
): Promise<Uint8Array> {
  const json = editor.getJSON() as DocNode;
  const { buildOdt } = await import("./export-odt");
  const images = await loadExportImages(json);
  return buildOdt(json, { ...documentOptions(title, style), images });
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
