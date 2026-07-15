import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  BorderStyle,
  ShadingType,
  LevelFormat,
  Table,
  TableRow,
  TableCell,
  WidthType,
} from "docx";
import type { Editor } from "@tiptap/react";
import type { DocxStyle, ExportPdfLineSpacing, PdfMargins } from "@/stores/app-store";
import { useAppStore } from "@/stores/app-store";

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

/** Visual presets for the two DOCX styles offered in Settings → Export. */
const DOCX_STYLE_PRESETS: Record<
  DocxStyle,
  {
    bodyFont: string;
    headingFont: string;
    headingColor: string; // hex without '#'
    monoFont: string;
  }
> = {
  classic: {
    bodyFont: "Georgia",
    headingFont: "Georgia",
    headingColor: "1A1A1A",
    monoFont: "Courier New",
  },
  modern: {
    bodyFont: "Calibri",
    headingFont: "Calibri",
    headingColor: "0075DE",
    monoFont: "Consolas",
  },
};

const MAX_LIST_LEVEL = 3;

type DocxBlock = Paragraph | Table;

interface ConvertContext {
  preset: (typeof DOCX_STYLE_PRESETS)[DocxStyle];
  variables: Record<string, string>;
}

export async function exportDocx(
  editor: Editor,
  title: string,
  style: DocxStyle = "classic",
): Promise<Uint8Array> {
  const json = editor.getJSON() as DocxNode;
  const preset = DOCX_STYLE_PRESETS[style];
  const variables =
    useAppStore.getState().projectManifest?.compileConfig?.variables ?? {};
  const children = convertNodesToDocx(json.content || [], { preset, variables });

  const headingBase = { font: preset.headingFont, color: preset.headingColor, bold: true };
  const doc = new Document({
    title,
    styles: {
      default: {
        document: { run: { font: preset.bodyFont, size: 22 } },
        heading1: {
          run: { ...headingBase, size: 40 },
          paragraph: { spacing: { before: 360, after: 160 } },
        },
        heading2: {
          run: { ...headingBase, size: 32 },
          paragraph: { spacing: { before: 280, after: 120 } },
        },
        heading3: {
          run: { ...headingBase, size: 26 },
          paragraph: { spacing: { before: 220, after: 100 } },
        },
        heading4: {
          run: { ...headingBase, size: 24 },
          paragraph: { spacing: { before: 180, after: 80 } },
        },
        heading5: {
          run: { ...headingBase, size: 22, italics: true },
          paragraph: { spacing: { before: 160, after: 80 } },
        },
        heading6: {
          run: { ...headingBase, size: 22, italics: true, bold: false },
          paragraph: { spacing: { before: 160, after: 80 } },
        },
      },
    },
    numbering: {
      config: [
        {
          reference: "default-numbering",
          levels: Array.from({ length: MAX_LIST_LEVEL + 1 }, (_, level) => ({
            level,
            format:
              level % 3 === 0
                ? LevelFormat.DECIMAL
                : level % 3 === 1
                  ? LevelFormat.LOWER_LETTER
                  : LevelFormat.LOWER_ROMAN,
            text: `%${level + 1}.`,
            alignment: AlignmentType.START,
            style: {
              paragraph: {
                indent: { left: 720 * (level + 1), hanging: 360 },
              },
            },
          })),
        },
      ],
    },
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}

const CALLOUT_COLORS: Record<string, string> = {
  info: "3B82F6",
  tip: "10B981",
  warning: "F59E0B",
  danger: "EF4444",
};

function convertNodesToDocx(
  nodes: DocxNode[],
  ctx: ConvertContext,
  listLevel = -1,
): DocxBlock[] {
  const blocks: DocxBlock[] = [];

  const pushListItems = (
    node: DocxNode,
    marker: (level: number) => Partial<ConstructorParameters<typeof Paragraph>[0] & object>,
  ) => {
    const level = Math.min(listLevel + 1, MAX_LIST_LEVEL);
    for (const item of node.content || []) {
      if (!item.content) continue;
      for (const child of item.content) {
        if (child.type === "paragraph") {
          blocks.push(
            new Paragraph({
              children: convertInlineContent(child.content || [], ctx),
              ...marker(level),
            }),
          );
        } else {
          // Nested lists (or other blocks) inside the list item
          blocks.push(...convertNodesToDocx([child], ctx, level));
        }
      }
    }
  };

  for (const node of nodes) {
    switch (node.type) {
      case "paragraph":
        blocks.push(
          new Paragraph({
            children: convertInlineContent(node.content || [], ctx),
            alignment: getAlignment(node.attrs?.textAlign as string),
          })
        );
        break;

      case "heading": {
        const level = Math.min(Math.max((node.attrs?.level as number) || 1, 1), 6);
        const headingLevel = [
          HeadingLevel.HEADING_1,
          HeadingLevel.HEADING_2,
          HeadingLevel.HEADING_3,
          HeadingLevel.HEADING_4,
          HeadingLevel.HEADING_5,
          HeadingLevel.HEADING_6,
        ][level - 1];
        blocks.push(
          new Paragraph({
            children: convertInlineContent(node.content || [], ctx),
            heading: headingLevel,
          })
        );
        break;
      }

      case "bulletList":
        pushListItems(node, (level) => ({ bullet: { level } }));
        break;

      case "orderedList":
        pushListItems(node, (level) => ({
          numbering: { reference: "default-numbering", level },
        }));
        break;

      case "taskList": {
        const level = Math.min(listLevel + 1, MAX_LIST_LEVEL);
        for (const item of node.content || []) {
          if (!item.content) continue;
          const checked = item.attrs?.checked === true;
          let first = true;
          for (const child of item.content) {
            if (child.type === "paragraph") {
              const runs = convertInlineContent(child.content || [], ctx);
              if (first) {
                runs.unshift(new TextRun({ text: checked ? "☑ " : "☐ " }));
                first = false;
              }
              blocks.push(
                new Paragraph({
                  children: runs,
                  indent: { left: 720 * (level + 1), hanging: 360 },
                }),
              );
            } else {
              blocks.push(...convertNodesToDocx([child], ctx, level));
            }
          }
        }
        break;
      }

      case "blockquote":
        for (const child of node.content || []) {
          blocks.push(
            new Paragraph({
              children: convertInlineContent(child.content || [], ctx),
              indent: { left: 720 },
              border: {
                left: { style: BorderStyle.SINGLE, size: 6, color: "999999", space: 10 },
              },
            })
          );
        }
        break;

      case "callout": {
        const color = CALLOUT_COLORS[(node.attrs?.type as string) || "info"] ?? CALLOUT_COLORS.info!;
        for (const child of node.content || []) {
          if (child.type === "paragraph") {
            blocks.push(
              new Paragraph({
                children: convertInlineContent(child.content || [], ctx),
                indent: { left: 720 },
                shading: { type: ShadingType.CLEAR, fill: "F8F8F8" },
                border: {
                  left: { style: BorderStyle.SINGLE, size: 12, color, space: 10 },
                },
              }),
            );
          } else {
            blocks.push(...convertNodesToDocx([child], ctx));
          }
        }
        break;
      }

      case "codeBlock":
      case "mermaidDiagram":
      case "mathBlock":
        blocks.push(
          new Paragraph({
            children: [
              new TextRun({
                text: getTextContent(node),
                font: ctx.preset.monoFont,
                size: 20,
              }),
            ],
            shading: { type: ShadingType.CLEAR, fill: "F5F5F5" },
          })
        );
        break;

      case "table":
        blocks.push(convertTable(node, ctx));
        break;

      case "image": {
        // Images are referenced by path/URL in the doc; embedding binaries is
        // out of scope here, so emit a readable placeholder instead of
        // silently dropping the node.
        const alt = (node.attrs?.alt as string) || (node.attrs?.caption as string) || "";
        blocks.push(
          new Paragraph({
            children: [
              new TextRun({ text: alt ? `[${alt}]` : "[image]", italics: true, color: "888888" }),
            ],
            alignment: AlignmentType.CENTER,
          }),
        );
        break;
      }

      case "horizontalRule":
        blocks.push(
          new Paragraph({
            border: {
              bottom: { style: BorderStyle.SINGLE, size: 1, color: "E5E7EB" },
            },
          })
        );
        break;

      case "footnoteContent": {
        const index = (node.attrs?.index as number) ?? 1;
        const runs: TextRun[] = [
          new TextRun({ text: `${index}. `, superScript: true }),
        ];
        for (const child of node.content || []) {
          runs.push(...convertInlineContent(child.content || [], ctx));
        }
        blocks.push(new Paragraph({ children: runs, spacing: { before: 80 } }));
        break;
      }

      case "layoutRow":
      case "layoutColumn":
        // Columns don't map to flowing DOCX content — flatten sequentially.
        blocks.push(...convertNodesToDocx(node.content || [], ctx));
        break;

      default:
        // For unknown nodes, try to extract text content
        if (node.content) {
          blocks.push(
            new Paragraph({
              children: convertInlineContent(node.content, ctx),
            })
          );
        }
        break;
    }
  }

  return blocks;
}

function convertTable(node: DocxNode, ctx: ConvertContext): Table {
  const rows: TableRow[] = [];

  for (const rowNode of node.content || []) {
    if (rowNode.type !== "tableRow") continue;
    const cells: TableCell[] = [];
    for (const cellNode of rowNode.content || []) {
      if (cellNode.type !== "tableCell" && cellNode.type !== "tableHeader") continue;
      const cellBlocks = convertNodesToDocx(cellNode.content || [], ctx);
      const paragraphs = cellBlocks.filter((b): b is Paragraph => b instanceof Paragraph);
      cells.push(
        new TableCell({
          children: paragraphs.length > 0 ? paragraphs : [new Paragraph({ text: "" })],
          columnSpan: (cellNode.attrs?.colspan as number) || undefined,
          rowSpan: (cellNode.attrs?.rowspan as number) || undefined,
          shading:
            cellNode.type === "tableHeader"
              ? { type: ShadingType.CLEAR, fill: "F5F5F5" }
              : undefined,
        }),
      );
    }
    if (cells.length > 0) rows.push(new TableRow({ children: cells }));
  }

  return new Table({
    rows,
    width: { size: 100, type: WidthType.PERCENTAGE },
  });
}

function convertInlineContent(nodes: DocxNode[], ctx: ConvertContext): TextRun[] {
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
        color?: string;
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
            opts.font = ctx.preset.monoFont;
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
          case "link":
            opts.color = "0563C1";
            opts.underline = {};
            break;
        }
      }

      runs.push(new TextRun(opts));
    } else if (node.type === "hardBreak") {
      runs.push(new TextRun({ break: 1 }));
    } else if (node.type === "footnoteRef") {
      runs.push(new TextRun({ text: String(node.attrs?.index ?? ""), superScript: true }));
    } else if (node.type === "variable") {
      const key = (node.attrs?.key as string) || "";
      runs.push(new TextRun({ text: ctx.variables[key] ?? `{{${key}}}` }));
    } else if (node.type === "mathInline") {
      runs.push(new TextRun({ text: getTextContent(node), font: ctx.preset.monoFont, size: 20 }));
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
