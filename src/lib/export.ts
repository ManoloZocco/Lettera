import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, BorderStyle, ShadingType } from "docx";
import type { Editor } from "@tiptap/react";
import type { ExportPdfLineSpacing, PdfMargins } from "@/stores/app-store";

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

// --- DOCX Export ---

interface DocxNode {
  type: string;
  content?: DocxNode[];
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
}

export async function exportDocx(editor: Editor, title: string): Promise<Uint8Array> {
  const json = editor.getJSON() as DocxNode;
  const children = convertNodesToDocx(json.content || []);

  const doc = new Document({
    title,
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}

function convertNodesToDocx(nodes: DocxNode[]): Paragraph[] {
  const paragraphs: Paragraph[] = [];

  for (const node of nodes) {
    switch (node.type) {
      case "paragraph":
        paragraphs.push(
          new Paragraph({
            children: convertInlineContent(node.content || []),
            alignment: getAlignment(node.attrs?.textAlign as string),
          })
        );
        break;

      case "heading": {
        const level = (node.attrs?.level as number) || 1;
        const headingLevel =
          level === 1
            ? HeadingLevel.HEADING_1
            : level === 2
            ? HeadingLevel.HEADING_2
            : HeadingLevel.HEADING_3;
        paragraphs.push(
          new Paragraph({
            children: convertInlineContent(node.content || []),
            heading: headingLevel,
          })
        );
        break;
      }

      case "bulletList":
        for (const item of node.content || []) {
          if (item.type === "listItem" && item.content) {
            for (const child of item.content) {
              paragraphs.push(
                new Paragraph({
                  children: convertInlineContent(child.content || []),
                  bullet: { level: 0 },
                })
              );
            }
          }
        }
        break;

      case "orderedList":
        for (const item of node.content || []) {
          if (item.type === "listItem" && item.content) {
            for (const child of item.content) {
              paragraphs.push(
                new Paragraph({
                  children: convertInlineContent(child.content || []),
                  numbering: { reference: "default-numbering", level: 0 },
                })
              );
            }
          }
        }
        break;

      case "blockquote":
        for (const child of node.content || []) {
          paragraphs.push(
            new Paragraph({
              children: convertInlineContent(child.content || []),
              indent: { left: 720 },
              border: {
                left: { style: BorderStyle.SINGLE, size: 6, color: "999999", space: 10 },
              },
            })
          );
        }
        break;

      case "codeBlock":
        paragraphs.push(
          new Paragraph({
            children: [
              new TextRun({
                text: getTextContent(node),
                font: "Courier New",
                size: 20,
              }),
            ],
            shading: { type: ShadingType.CLEAR, fill: "F5F5F5" },
          })
        );
        break;

      case "horizontalRule":
        paragraphs.push(
          new Paragraph({
            border: {
              bottom: { style: BorderStyle.SINGLE, size: 1, color: "E5E7EB" },
            },
          })
        );
        break;

      default:
        // For unknown nodes, try to extract text content
        if (node.content) {
          paragraphs.push(
            new Paragraph({
              children: convertInlineContent(node.content),
            })
          );
        }
        break;
    }
  }

  return paragraphs;
}

function convertInlineContent(nodes: DocxNode[]): TextRun[] {
  const runs: TextRun[] = [];

  for (const node of nodes) {
    if (node.type === "text" && node.text) {
      const opts: {
        text: string;
        bold?: boolean;
        italics?: boolean;
        underline?: object;
        strike?: boolean;
        superScript?: boolean;
        subScript?: boolean;
        highlight?: "yellow" | "green" | "cyan" | "magenta" | "red" | "blue" | "darkYellow" | "none";
        font?: string;
        size?: number;
      } = { text: node.text };

      for (const mark of node.marks || []) {
        switch (mark.type) {
          case "bold":
            opts.bold = true;
            break;
          case "italic":
            opts.italics = true;
            break;
          case "underline":
            opts.underline = {};
            break;
          case "strike":
            opts.strike = true;
            break;
          case "code":
            opts.font = "Courier New";
            opts.size = 20;
            break;
          case "superscript":
            opts.superScript = true;
            break;
          case "subscript":
            opts.subScript = true;
            break;
          case "highlight":
            opts.highlight = "yellow";
            break;
        }
      }

      runs.push(new TextRun(opts));
    } else if (node.type === "hardBreak") {
      runs.push(new TextRun({ break: 1 }));
    }
  }

  return runs;
}

function getTextContent(node: DocxNode): string {
  if (node.text) return node.text;
  return (node.content || []).map(getTextContent).join("");
}

function getAlignment(align?: string): (typeof AlignmentType)[keyof typeof AlignmentType] | undefined {
  switch (align) {
    case "center":
      return AlignmentType.CENTER;
    case "right":
      return AlignmentType.RIGHT;
    case "justify":
      return AlignmentType.JUSTIFIED;
    default:
      return undefined;
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
