/**
 * TipTap JSON → Word (.docx).
 *
 * Built on the `docx` library. Footnotes become real Word footnotes, links
 * real hyperlinks and images are embedded, so the file can go straight to an
 * editor or a journal without being fixed by hand.
 */
import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  FootnoteReferenceRun,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  LineRuleType,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  type IParagraphOptions,
  type ParagraphChild,
} from "docx";
import {
  A4_HEIGHT_TWIPS,
  A4_WIDTH_TWIPS,
  CALLOUT_COLORS,
  FootnotePlan,
  HEADING_SIZES_PT,
  STYLE_PRESETS,
  contentWidthTwips,
  footnoteParagraphs,
  imageDisplaySize,
  imagePlaceholder,
  languageTag,
  lineHeightFactor,
  marginTwips,
  parseCssColor,
  textOf,
  twipsToPx,
  type DocNode,
  type DocumentExportOptions,
} from "./export-document";

type Block = Paragraph | Table;

/** Word supports nine list levels (0-8). */
const MAX_LIST_LEVEL = 8;
/** Indent of one list level, and the hanging indent of its marker. */
const LIST_STEP = 360;
const LIST_HANGING = 360;
const QUOTE_INDENT = 567; // 1 cm
const BULLETS = ["•", "◦", "▪"];
const ORDERED_FORMATS = [LevelFormat.DECIMAL, LevelFormat.LOWER_LETTER, LevelFormat.LOWER_ROMAN];
const LINK_COLOR = "0563C1";

interface Env {
  /** Left indent inherited from quotes, callouts and list items, in twips. */
  indent: number;
  listLevel: number;
  border?: { color: string; size: number };
  fill?: string;
  bold?: boolean;
  /** Width available to tables and images, in twips. */
  width: number;
}

interface Run {
  bold?: boolean;
  italics?: boolean;
  underline?: object;
  strike?: boolean;
  superScript?: boolean;
  subScript?: boolean;
  font?: string;
  size?: number;
  color?: string;
  highlight?: "yellow";
  shading?: { type: typeof ShadingType.CLEAR; fill: string; color: string };
}

class DocxWriter {
  private preset: (typeof STYLE_PRESETS)[keyof typeof STYLE_PRESETS];
  private footnotes: FootnotePlan;
  private notes: Record<number, { children: Paragraph[] }> = {};
  private numbering: { reference: string; start: number }[] = [];
  private pendingBreak = false;
  private monoSize: number;

  constructor(
    private doc: DocNode,
    private opts: DocumentExportOptions,
  ) {
    this.preset = STYLE_PRESETS[opts.style ?? "classic"];
    this.footnotes = new FootnotePlan(doc);
    this.monoSize = Math.round((opts.fontSizePt ?? 11) * 2 * 0.9);
  }

  build(): Document {
    const width = contentWidthTwips(this.opts.margins);
    const children = this.blocks(this.doc.content ?? [], { indent: 0, listLevel: -1, width });
    if (children.length === 0) children.push(new Paragraph({}));
    return new Document({
      title: this.opts.title,
      creator: this.opts.author ?? "",
      lastModifiedBy: this.opts.author ?? "",
      styles: this.styles(),
      numbering: { config: this.numberingConfig() },
      footnotes: this.notes,
      sections: [
        {
          properties: {
            page: {
              size: { width: A4_WIDTH_TWIPS, height: A4_HEIGHT_TWIPS },
              margin: {
                top: marginTwips(this.opts.margins),
                bottom: marginTwips(this.opts.margins),
                left: marginTwips(this.opts.margins),
                right: marginTwips(this.opts.margins),
              },
            },
          },
          footers: this.opts.pageNumbers
            ? {
                default: new Footer({
                  children: [
                    new Paragraph({
                      alignment:
                        this.opts.pageNumbers === "bottomRight" ? AlignmentType.RIGHT : AlignmentType.CENTER,
                      children: [new TextRun({ children: [PageNumber.CURRENT] })],
                    }),
                  ],
                }),
              }
            : undefined,
          children,
        },
      ],
    });
  }

  private styles() {
    const lang = languageTag(this.opts.language);
    const language = lang ? { value: `${lang.language}-${lang.country}` } : undefined;
    const bodySize = Math.round((this.opts.fontSizePt ?? 11) * 2);
    const headingBase = { font: this.preset.headingFont, color: this.preset.headingColor, bold: true };
    const heading = (level: number) => ({
      run: {
        ...headingBase,
        size: HEADING_SIZES_PT[level - 1]! * 2,
        ...(level >= 5 ? { italics: true } : {}),
        ...(level === 6 ? { bold: false } : {}),
      },
      paragraph: {
        spacing: { before: [360, 280, 220, 180, 160, 160][level - 1], after: [160, 120, 100, 80, 80, 80][level - 1] },
        keepNext: true,
      },
    });
    return {
      default: {
        document: {
          run: { font: this.opts.bodyFont ?? this.preset.bodyFont, size: bodySize, language },
          paragraph: {
            spacing: {
              after: 120,
              line: Math.round(240 * lineHeightFactor(this.opts.lineSpacing)),
              // Without an explicit rule LibreOffice reads the value as exact and clips images.
              lineRule: LineRuleType.AUTO,
            },
          },
        },
        heading1: heading(1),
        heading2: heading(2),
        heading3: heading(3),
        heading4: heading(4),
        heading5: heading(5),
        heading6: heading(6),
      },
      paragraphStyles: [
        {
          id: "Caption",
          name: "Caption",
          basedOn: "Normal",
          next: "Normal",
          run: { italics: true, size: Math.max(16, bodySize - 4), color: "555555" },
          paragraph: { alignment: AlignmentType.CENTER, spacing: { before: 60, after: 200 } },
        },
      ],
    };
  }

  private numberingConfig() {
    const indent = (level: number) => ({
      paragraph: { indent: { left: LIST_STEP * (level + 1) + LIST_HANGING, hanging: LIST_HANGING } },
    });
    const levels = (make: (level: number) => object) =>
      Array.from({ length: MAX_LIST_LEVEL + 1 }, (_, level) => ({
        level,
        alignment: AlignmentType.START,
        style: indent(level),
        ...make(level),
      }));
    return [
      {
        reference: "bullets",
        levels: levels((level) => ({ format: LevelFormat.BULLET, text: BULLETS[level % BULLETS.length] })),
      },
      // One definition per ordered list: each one restarts at its own `start`.
      ...this.numbering.map(({ reference, start }) => ({
        reference,
        levels: levels((level) => ({
          format: ORDERED_FORMATS[level % ORDERED_FORMATS.length],
          text: `%${level + 1}.`,
          start,
        })),
      })),
    ];
  }

  /** Every body paragraph goes through here so a pending page break lands on it. */
  private para(options: IParagraphOptions): Paragraph {
    if (this.pendingBreak) {
      this.pendingBreak = false;
      return new Paragraph({ ...options, pageBreakBefore: true });
    }
    return new Paragraph(options);
  }

  private blockProps(env: Env): Partial<IParagraphOptions> {
    return {
      ...(env.indent ? { indent: { left: env.indent } } : {}),
      ...(env.border
        ? { border: { left: { style: BorderStyle.SINGLE, size: env.border.size, color: env.border.color, space: 8 } } }
        : {}),
      ...(env.fill ? { shading: { type: ShadingType.CLEAR, fill: env.fill, color: "auto" } } : {}),
    };
  }

  private blocks(nodes: DocNode[], env: Env): Block[] {
    const out: Block[] = [];
    for (const node of nodes) {
      const produced = this.block(node, env);
      // Two tables in a row would fuse into one in Word: keep a thin paragraph between.
      if (out[out.length - 1] instanceof Table && produced[0] instanceof Table) {
        out.push(new Paragraph({ spacing: { after: 0, line: 240, lineRule: LineRuleType.AUTO }, children: [] }));
      }
      out.push(...produced);
    }
    return out;
  }

  private block(node: DocNode, env: Env): Block[] {
    switch (node.type) {
      case "paragraph":
        return [
          this.para({
            ...this.blockProps(env),
            children: this.inline(node.content ?? [], env),
            alignment: alignment(node.attrs?.textAlign),
          }),
        ];

      case "heading": {
        const level = Math.min(Math.max(Number(node.attrs?.level) || 1, 1), 6);
        return [
          this.para({
            ...this.blockProps(env),
            children: this.inline(node.content ?? [], env),
            heading: [
              HeadingLevel.HEADING_1,
              HeadingLevel.HEADING_2,
              HeadingLevel.HEADING_3,
              HeadingLevel.HEADING_4,
              HeadingLevel.HEADING_5,
              HeadingLevel.HEADING_6,
            ][level - 1],
            alignment: alignment(node.attrs?.textAlign),
          }),
        ];
      }

      case "bulletList":
      case "orderedList":
      case "taskList":
        return this.list(node, env);

      case "blockquote":
        return this.blocks(node.content ?? [], {
          ...env,
          indent: env.indent + QUOTE_INDENT,
          border: { color: "999999", size: 6 },
          width: env.width - QUOTE_INDENT,
        });

      case "callout": {
        const color = CALLOUT_COLORS[(node.attrs?.type as string) || "info"] ?? CALLOUT_COLORS.info!;
        return this.blocks(node.content ?? [], {
          ...env,
          indent: env.indent + QUOTE_INDENT,
          border: { color, size: 18 },
          fill: "F8F8F8",
          width: env.width - QUOTE_INDENT,
        });
      }

      case "codeBlock":
      case "mermaidDiagram":
      case "mathBlock":
        return [
          this.para({
            ...this.blockProps(env),
            shading: { type: ShadingType.CLEAR, fill: "F5F5F5", color: "auto" },
            spacing: { line: 240, lineRule: LineRuleType.AUTO },
            children: this.codeRuns(textOf(node)),
          }),
        ];

      case "table":
        return this.table(node, env);

      case "image":
        return this.image(node, env);

      case "horizontalRule":
        return [
          this.para({
            ...this.blockProps(env),
            border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "BFBFBF", space: 1 } },
          }),
        ];

      case "pageBreak":
        this.pendingBreak = true;
        return [];

      case "footnoteContent": {
        // Referenced notes already live at their reference; an orphan keeps
        // its text at the end rather than disappearing.
        if (this.footnotes.isReferenced(node)) return [];
        const index = Number(node.attrs?.index) || 1;
        return footnoteParagraphs(node).map((inline, i) =>
          this.para({
            children: [
              ...(i === 0 ? [new TextRun({ text: `${index}. `, superScript: true })] : []),
              ...this.inline(inline, env),
            ],
          }),
        );
      }

      case "layoutRow":
      case "layoutColumn":
        // Columns don't map to flowing text: keep them one after the other.
        return this.blocks(node.content ?? [], env);

      default:
        if (!node.content) return [];
        if (node.content.some((c) => c.type === "text" || c.type === "hardBreak")) {
          return [this.para({ ...this.blockProps(env), children: this.inline(node.content, env) })];
        }
        return this.blocks(node.content, env);
    }
  }

  private list(node: DocNode, env: Env): Block[] {
    const level = Math.min(env.listLevel + 1, MAX_LIST_LEVEL);
    const out: Block[] = [];
    let reference = "bullets";
    if (node.type === "orderedList") {
      reference = `ordered-${this.numbering.length + 1}`;
      this.numbering.push({ reference, start: Math.max(1, Number(node.attrs?.start) || 1) });
    }
    // Where the text of an item starts, so continuation paragraphs line up.
    const textIndent = env.indent + LIST_STEP * (level + 1) + LIST_HANGING;

    for (const item of node.content ?? []) {
      let first = true;
      for (const child of item.content ?? []) {
        if (child.type === "paragraph" && first) {
          first = false;
          const runs = this.inline(child.content ?? [], env);
          const base = { ...this.blockProps(env), alignment: alignment(child.attrs?.textAlign) };
          if (node.type === "taskList") {
            runs.unshift(new TextRun({ text: item.attrs?.checked === true ? "☑ " : "☐ " }));
            out.push(this.para({ ...base, children: runs, indent: { left: textIndent, hanging: LIST_HANGING } }));
          } else {
            out.push(
              this.para({
                ...base,
                children: runs,
                numbering: { reference, level },
                // Explicit so lists inside quotes keep the quote's indent too.
                indent: { left: textIndent, hanging: LIST_HANGING },
              }),
            );
          }
        } else if (child.type === "bulletList" || child.type === "orderedList" || child.type === "taskList") {
          first = false;
          out.push(...this.list(child, { ...env, listLevel: level }));
        } else {
          first = false;
          out.push(
            ...this.block(child, { ...env, indent: textIndent, listLevel: level, width: env.width - textIndent }),
          );
        }
      }
    }
    return out;
  }

  private codeRuns(text: string): TextRun[] {
    const lines = text.replace(/\n$/, "").split("\n");
    return lines.map(
      (line, i) =>
        new TextRun({
          text: line.replace(/\t/g, "    "),
          font: this.preset.monoFont,
          size: this.monoSize,
          ...(i > 0 ? { break: 1 } : {}),
        }),
    );
  }

  private table(node: DocNode, env: Env): Block[] {
    const rowsNodes = (node.content ?? []).filter((r) => r.type === "tableRow");
    if (rowsNodes.length === 0) return [];

    // Column widths: TipTap stores pixel widths per cell (`colwidth`); scale
    // them to the text column, sharing the rest evenly where none is set.
    const firstRow = rowsNodes[0]!.content ?? [];
    const pixelWidths: (number | null)[] = [];
    for (const cell of firstRow) {
      const span = Math.max(1, Number(cell.attrs?.colspan) || 1);
      const widths = Array.isArray(cell.attrs?.colwidth) ? (cell.attrs.colwidth as unknown[]) : [];
      for (let i = 0; i < span; i++) {
        const w = Number(widths[i]);
        pixelWidths.push(Number.isFinite(w) && w > 0 ? w : null);
      }
    }
    const columns = Math.max(1, pixelWidths.length);
    const known = pixelWidths.filter((w): w is number => w !== null);
    const fallback = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 1;
    const raw = pixelWidths.map((w) => w ?? fallback);
    const total = raw.reduce((a, b) => a + b, 0) || columns;
    const width = Math.max(1440, env.width);
    const columnWidths = raw.map((w) => Math.round((w / total) * width));

    const rows = rowsNodes.map((rowNode) => {
      const cellsNodes = (rowNode.content ?? []).filter(
        (c) => c.type === "tableCell" || c.type === "tableHeader",
      );
      const isHeaderRow = cellsNodes.length > 0 && cellsNodes.every((c) => c.type === "tableHeader");
      let col = 0;
      const cells = cellsNodes.map((cellNode) => {
        const span = Math.max(1, Number(cellNode.attrs?.colspan) || 1);
        const cellWidth = columnWidths.slice(col, col + span).reduce((a, b) => a + b, 0);
        col += span;
        const header = cellNode.type === "tableHeader";
        const content = this.blocks(cellNode.content ?? [], {
          indent: 0,
          listLevel: -1,
          width: Math.max(720, cellWidth - 216),
          bold: header || undefined,
        });
        // A Word cell must end with a paragraph.
        if (content.length === 0 || !(content[content.length - 1] instanceof Paragraph)) {
          content.push(new Paragraph({}));
        }
        return new TableCell({
          children: content,
          columnSpan: span > 1 ? span : undefined,
          rowSpan: Number(cellNode.attrs?.rowspan) > 1 ? Number(cellNode.attrs?.rowspan) : undefined,
          width: { size: cellWidth, type: WidthType.DXA },
          shading: header ? { type: ShadingType.CLEAR, fill: "F2F2F2", color: "auto" } : undefined,
        });
      });
      return new TableRow({ children: cells, tableHeader: isHeaderRow || undefined, cantSplit: true });
    });

    const out: Block[] = [];
    if (this.pendingBreak) out.push(this.para({ children: [] }));
    out.push(
      new Table({
        rows,
        columnWidths,
        width: { size: columnWidths.reduce((a, b) => a + b, 0), type: WidthType.DXA },
        ...(env.indent ? { indent: { size: env.indent, type: WidthType.DXA } } : {}),
      }),
    );
    return out;
  }

  private image(node: DocNode, env: Env): Block[] {
    const src = node.attrs?.src as string | undefined;
    const image = src ? this.opts.images?.get(src) : undefined;
    const caption = (node.attrs?.caption as string) || "";
    const out: Block[] = [];

    if (image) {
      const size = imageDisplaySize(node, image, twipsToPx(env.width));
      const alt = (node.attrs?.alt as string) || caption || "";
      out.push(
        this.para({
          ...this.blockProps(env),
          alignment: AlignmentType.CENTER,
          keepNext: Boolean(caption),
          children: [
            new ImageRun({
              type: image.type,
              data: image.data,
              transformation: size,
              altText: { name: alt || "image", title: alt, description: alt },
            }),
          ],
        }),
      );
    } else {
      out.push(
        this.para({
          ...this.blockProps(env),
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: imagePlaceholder(node), italics: true, color: "888888" })],
        }),
      );
    }
    if (caption && image) {
      out.push(this.para({ style: "Caption", children: [new TextRun({ text: caption })] }));
    }
    return out;
  }

  private inline(nodes: DocNode[], env: Env, inNote = false): ParagraphChild[] {
    const out: ParagraphChild[] = [];
    let link: { href: string; runs: ParagraphChild[] } | null = null;
    const flush = () => {
      if (link) out.push(new ExternalHyperlink({ link: link.href, children: link.runs }));
      link = null;
    };

    for (const node of nodes) {
      const href = node.marks?.find((m) => m.type === "link")?.attrs?.href;
      const target = typeof href === "string" && href && !href.startsWith("#") ? href : null;
      if (!target || target !== (link as { href: string } | null)?.href) flush();

      const runs = this.inlineNode(node, env, inNote);
      if (target) {
        link ??= { href: target, runs: [] };
        link.runs.push(...runs);
      } else {
        out.push(...runs);
      }
    }
    flush();
    return out;
  }

  private inlineNode(node: DocNode, env: Env, inNote: boolean): ParagraphChild[] {
    switch (node.type) {
      case "text":
        return node.text ? [new TextRun({ text: node.text, ...this.runProps(node, env) })] : [];
      case "hardBreak":
        return [new TextRun({ break: 1 })];
      case "variable": {
        const key = (node.attrs?.key as string) || "";
        return [new TextRun({ text: this.opts.variables?.[key] ?? `{{${key}}}`, ...this.runProps(node, env) })];
      }
      case "mathInline":
        return [new TextRun({ text: textOf(node), font: this.preset.monoFont, size: this.monoSize })];
      case "footnoteRef": {
        const note = inNote ? null : this.footnotes.take(node);
        if (!note) {
          return [new TextRun({ text: String(node.attrs?.index ?? ""), superScript: true })];
        }
        if (!note.first) return [new TextRun({ text: String(note.number), superScript: true })];
        this.notes[note.number] = {
          children: footnoteParagraphs(note.content).map(
            (inline) => new Paragraph({ children: this.inline(inline, env, true) }),
          ),
        };
        return [new FootnoteReferenceRun(note.number)];
      }
      default:
        return node.content ? this.inline(node.content, env, inNote) : [];
    }
  }

  private runProps(node: DocNode, env: Env): Run {
    const run: Run = env.bold ? { bold: true } : {};
    for (const mark of node.marks ?? []) {
      switch (mark.type) {
        case "bold":
          run.bold = true;
          break;
        case "italic":
          run.italics = true;
          break;
        case "underline":
          run.underline = {};
          break;
        case "strike":
          run.strike = true;
          break;
        case "code":
          run.font = this.preset.monoFont;
          run.size = this.monoSize;
          break;
        case "superscript":
          run.superScript = true;
          break;
        case "subscript":
          run.subScript = true;
          break;
        case "highlight": {
          const fill = parseCssColor(mark.attrs?.color);
          if (fill) run.shading = { type: ShadingType.CLEAR, fill, color: "auto" };
          else run.highlight = "yellow";
          break;
        }
        case "textStyle": {
          const color = parseCssColor(mark.attrs?.color);
          if (color) run.color = color;
          break;
        }
        case "link":
          run.color = LINK_COLOR;
          run.underline = {};
          break;
      }
    }
    return run;
  }
}

function alignment(value: unknown) {
  switch (value) {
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

export async function buildDocx(doc: DocNode, opts: DocumentExportOptions): Promise<Uint8Array> {
  // Not toBuffer: that asks JSZip for a Node Buffer, which the webview lacks.
  return new Uint8Array(await Packer.toArrayBuffer(new DocxWriter(doc, opts).build()));
}
