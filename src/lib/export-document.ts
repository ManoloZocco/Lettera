/**
 * What the DOCX and ODT writers share: the options they accept, the page
 * geometry, and the passes over the editor JSON that do not depend on the
 * target format (footnote numbering, colours, image sizing).
 *
 * Both writers take the TipTap JSON of a document, so a single-file export
 * and a compiled project go through exactly the same code.
 */
import type { DocxStyle, SpellcheckLanguage } from "@/stores/app-store";
import type { ExportImage, ExportImageMap } from "./export-images";

export interface DocNode {
  type: string;
  content?: DocNode[];
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
}

export type LineSpacing = "single" | "onePointFive" | "double";
export type PageMargins = "narrow" | "normal" | "wide";
export type PageNumberPosition = "bottomCenter" | "bottomRight";

export interface DocumentExportOptions {
  title: string;
  style?: DocxStyle;
  /** Author written into the file properties; empty when unknown. */
  author?: string;
  language?: SpellcheckLanguage;
  variables?: Record<string, string>;
  /** Overrides the body font of the style preset (compile settings). */
  bodyFont?: string;
  fontSizePt?: number;
  /** When omitted the body keeps a comfortable 1.15 line height. */
  lineSpacing?: LineSpacing;
  margins?: PageMargins;
  pageNumbers?: PageNumberPosition | false;
  images?: ExportImageMap;
}

export const STYLE_PRESETS: Record<
  DocxStyle,
  { bodyFont: string; headingFont: string; headingColor: string; monoFont: string }
> = {
  classic: { bodyFont: "Georgia", headingFont: "Georgia", headingColor: "1A1A1A", monoFont: "Courier New" },
  modern: { bodyFont: "Calibri", headingFont: "Calibri", headingColor: "0075DE", monoFont: "Consolas" },
};

export const CALLOUT_COLORS: Record<string, string> = {
  info: "3B82F6",
  tip: "10B981",
  warning: "F59E0B",
  danger: "EF4444",
};

/** Heading sizes in points, h1 → h6. */
export const HEADING_SIZES_PT = [20, 16, 13, 12, 11, 11];

// ISO A4, in twentieths of a point.
export const A4_WIDTH_TWIPS = 11906;
export const A4_HEIGHT_TWIPS = 16838;

/** Same values the compiled HTML/PDF uses: 0.7in, 1in, 1.3in. */
export function marginTwips(margins: PageMargins = "normal"): number {
  return margins === "narrow" ? 1008 : margins === "wide" ? 1872 : 1440;
}

export function contentWidthTwips(margins?: PageMargins): number {
  return A4_WIDTH_TWIPS - 2 * marginTwips(margins);
}

export function lineHeightFactor(spacing?: LineSpacing): number {
  if (spacing === "single") return 1;
  if (spacing === "onePointFive") return 1.5;
  if (spacing === "double") return 2;
  return 1.15;
}

export const twipsToCm = (twips: number) => (twips / 1440) * 2.54;
/** CSS pixels (96 dpi) per twip. */
export const twipsToPx = (twips: number) => twips / 15;
export const pxToCm = (px: number) => (px / 96) * 2.54;

const REGIONS: Record<Exclude<SpellcheckLanguage, "disabled">, string> = {
  it: "IT",
  en: "US",
  fr: "FR",
  es: "ES",
  de: "DE",
  pt: "PT",
};

export function languageTag(
  lang?: SpellcheckLanguage,
): { language: string; country: string } | null {
  if (!lang || lang === "disabled") return null;
  return { language: lang, country: REGIONS[lang] };
}

export function textOf(node: DocNode): string {
  if (node.text) return node.text;
  return (node.content ?? []).map(textOf).join("");
}

/** Returns the colour as RRGGBB, or null for anything that is not a literal colour. */
export function parseCssColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  let m = /^#([0-9a-f]{3})$/i.exec(v);
  if (m) return m[1]!.split("").map((c) => c + c).join("").toUpperCase();
  m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(v);
  if (m) return m[1]!.toUpperCase();
  m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(v);
  if (m) {
    return [m[1], m[2], m[3]]
      .map((n) => Math.min(255, Number(n)).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase();
  }
  return null;
}

/**
 * Footnote numbering for the whole document.
 *
 * Lettera keeps the note text in `footnoteContent` blocks at the end and puts
 * a `footnoteRef` atom in the text. Word and Writer want the text of the note
 * at the point of reference instead, so each reference is paired with its
 * content here. Notes are numbered in order of first reference, which is also
 * the order Word and Writer number them in. A note referenced twice is only
 * embedded once; the later references print its number.
 */
export class FootnotePlan {
  private byId = new Map<string, DocNode>();
  private byIndex = new Map<number, DocNode>();
  private numbers = new Map<DocNode, number>();
  private emitted = new Set<DocNode>();

  constructor(doc: DocNode) {
    this.collectContents(doc);
    this.numberReferences(doc);
  }

  private collectContents(node: DocNode): void {
    if (node.type === "footnoteContent") {
      const id = node.attrs?.id;
      if (typeof id === "string" && id) this.byId.set(id, node);
      const index = Number(node.attrs?.index);
      if (Number.isFinite(index) && !this.byIndex.has(index)) this.byIndex.set(index, node);
      return;
    }
    for (const child of node.content ?? []) this.collectContents(child);
  }

  private numberReferences(node: DocNode): void {
    if (node.type === "footnoteRef") {
      const content = this.contentFor(node);
      if (content && !this.numbers.has(content)) this.numbers.set(content, this.numbers.size + 1);
      return;
    }
    if (node.type === "footnoteContent") return;
    for (const child of node.content ?? []) this.numberReferences(child);
  }

  private contentFor(ref: DocNode): DocNode | undefined {
    const id = ref.attrs?.id;
    if (typeof id === "string" && id) return this.byId.get(id);
    return this.byIndex.get(Number(ref.attrs?.index));
  }

  /** Call once per reference, in document order. */
  take(ref: DocNode): { number: number; content: DocNode; first: boolean } | null {
    const content = this.contentFor(ref);
    if (!content) return null;
    const first = !this.emitted.has(content);
    this.emitted.add(content);
    return { number: this.numbers.get(content)!, content, first };
  }

  /** True when the block is carried by a reference and must not repeat in the body. */
  isReferenced(content: DocNode): boolean {
    return this.numbers.has(content);
  }
}

/** The inline children of a footnote, whether stored inline or wrapped in paragraphs. */
export function footnoteParagraphs(content: DocNode): DocNode[][] {
  const children = content.content ?? [];
  if (children.every((c) => c.type === "paragraph")) return children.map((c) => c.content ?? []);
  return [children];
}

/** Display size in CSS pixels, never wider than the text column. */
export function imageDisplaySize(
  node: DocNode,
  image: ExportImage,
  columnPx: number,
): { width: number; height: number } {
  const preset = node.attrs?.widthPreset;
  const percent = Number(node.attrs?.width);
  let width: number;
  if (preset === "wide" || preset === "full") width = columnPx;
  else if (Number.isFinite(percent) && percent > 0) width = (columnPx * percent) / 100;
  else width = image.width;
  width = Math.max(1, Math.min(width, columnPx));
  const height = image.width > 0 ? (width * image.height) / image.width : width;
  return { width: Math.round(width), height: Math.round(height) };
}

export function imagePlaceholder(node: DocNode): string {
  const alt = (node.attrs?.alt as string) || (node.attrs?.caption as string) || "";
  return alt ? `[${alt}]` : "[image]";
}
