/**
 * TipTap JSON → OpenDocument Text (.odt), for LibreOffice, Collabora,
 * OnlyOffice and any editor that follows the ISO standard.
 *
 * The package is assembled by hand with JSZip: `mimetype` first and stored
 * uncompressed, then `content.xml`, `styles.xml`, `meta.xml`, the pictures
 * and the manifest. Paragraph and text formatting go into automatic styles
 * generated on demand, one per distinct combination, as Writer itself does.
 */
import JSZip from "jszip";
import {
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
  pxToCm,
  textOf,
  twipsToCm,
  type DocNode,
  type DocumentExportOptions,
} from "./export-document";
import { MIME_BY_TYPE, type ExportImage } from "./export-images";

const NS = [
  'xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"',
  'xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0"',
  'xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"',
  'xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0"',
  'xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0"',
  'xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0"',
  'xmlns:xlink="http://www.w3.org/1999/xlink"',
  'xmlns:dc="http://purl.org/dc/elements/1.1/"',
  'xmlns:meta="urn:oasis:names:tc:opendocument:xmlns:meta:1.0"',
  'xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0"',
].join(" ");

const LIST_STEP_CM = 0.635;
const QUOTE_INDENT_CM = 1;
const MAX_LIST_LEVEL = 10;
const BULLETS = ["•", "◦", "▪"];
const ORDERED_FORMATS = ["1", "a", "i"];

type ListKind = "bullet" | "ordered" | "task";
const LIST_KIND: Record<string, ListKind> = { bulletList: "bullet", orderedList: "ordered", taskList: "task" };

interface ParaProps {
  parent: string;
  align?: string;
  breakBefore?: boolean;
  marginLeftCm?: number;
  border?: string;
  background?: string;
  keepNext?: boolean;
}

interface TextProps {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  mono?: boolean;
  position?: "super" | "sub";
  color?: string;
  background?: string;
}

interface Env {
  marginLeftCm: number;
  border?: string;
  background?: string;
  bold?: boolean;
  /** Inside a list item the list style owns the indentation. */
  inList?: boolean;
  widthCm: number;
}

/** Escapes text for XML and drops the control characters XML 1.0 forbids. */
function esc(s: string): string {
  return s
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Writer collapses runs of whitespace like HTML, so spaces beyond the first,
 * tabs and line breaks need their own elements. `keepIndent` also protects
 * spaces at the start of a line, which matters for code.
 */
function odfText(s: string, keepIndent = false): string {
  let out = "";
  let lineStart = true;
  for (const token of s.match(/ +|\t|\n|[^ \t\n]+/g) ?? []) {
    if (token === "\n") {
      out += "<text:line-break/>";
      lineStart = true;
      continue;
    }
    if (token === "\t") out += "<text:tab/>";
    else if (token[0] === " ") {
      const n = token.length;
      if (keepIndent && lineStart) out += n === 1 ? "<text:s/>" : `<text:s text:c="${n}"/>`;
      else out += n === 1 ? " " : n === 2 ? " <text:s/>" : ` <text:s text:c="${n - 1}"/>`;
    } else out += esc(token);
    lineStart = false;
  }
  return out;
}

const cm = (n: number) => `${Math.max(0, Math.round(n * 1000) / 1000)}cm`;

class OdtWriter {
  private preset: (typeof STYLE_PRESETS)[keyof typeof STYLE_PRESETS];
  private footnotes: FootnotePlan;
  private paraStyles = new Map<string, { name: string; props: ParaProps }>();
  private textStyles = new Map<string, { name: string; props: TextProps }>();
  private extraStyles: string[] = [];
  private listStyles: string[] = [];
  private pictures = new Map<ExportImage, string>();
  private tableCount = 0;
  private frameCount = 0;
  private pendingBreak = false;

  constructor(
    private doc: DocNode,
    private opts: DocumentExportOptions,
  ) {
    this.preset = STYLE_PRESETS[opts.style ?? "classic"];
    this.footnotes = new FootnotePlan(doc);
  }

  async build(): Promise<Uint8Array> {
    const widthCm = twipsToCm(contentWidthTwips(this.opts.margins));
    const body = this.blocks(this.doc.content ?? [], { marginLeftCm: 0, widthCm }) || "<text:p/>";

    const zip = new JSZip();
    // The mimetype entry must come first and uncompressed so the file can be
    // recognised without inflating anything.
    zip.file("mimetype", "application/vnd.oasis.opendocument.text", { compression: "STORE" });
    zip.file("content.xml", this.contentXml(body));
    zip.file("styles.xml", this.stylesXml());
    zip.file("meta.xml", this.metaXml());
    for (const [image, path] of this.pictures) zip.file(path, image.data);
    zip.file("META-INF/manifest.xml", this.manifestXml());
    return zip.generateAsync({ type: "uint8array", compression: "DEFLATE", mimeType: "application/vnd.oasis.opendocument.text" });
  }

  // ── Styles ────────────────────────────────────────────

  /** Returns the style to put on a body paragraph, consuming a pending page break. */
  private pStyle(props: ParaProps, env?: Env): string {
    const full: ParaProps = { ...props };
    if (env && !env.inList) {
      if (env.marginLeftCm) full.marginLeftCm = env.marginLeftCm;
      if (env.border) full.border = env.border;
      if (env.background) full.background = env.background;
    }
    if (this.pendingBreak) {
      full.breakBefore = true;
      this.pendingBreak = false;
    }
    const { parent, ...rest } = full;
    if (Object.values(rest).every((v) => v === undefined)) return parent;
    const key = JSON.stringify(full);
    let entry = this.paraStyles.get(key);
    if (!entry) {
      entry = { name: `P${this.paraStyles.size + 1}`, props: full };
      this.paraStyles.set(key, entry);
    }
    return entry.name;
  }

  private tStyle(props: TextProps): string | null {
    const clean = Object.fromEntries(Object.entries(props).filter(([, v]) => v !== undefined && v !== false));
    if (Object.keys(clean).length === 0) return null;
    const key = JSON.stringify(clean);
    let entry = this.textStyles.get(key);
    if (!entry) {
      entry = { name: `T${this.textStyles.size + 1}`, props: clean as TextProps };
      this.textStyles.set(key, entry);
    }
    return entry.name;
  }

  private paraStyleXml(name: string, p: ParaProps): string {
    const attrs = [
      p.align ? `fo:text-align="${p.align}"` : "",
      p.align === "justify" ? 'style:justify-single-word="false"' : "",
      p.breakBefore ? 'fo:break-before="page"' : "",
      p.marginLeftCm ? `fo:margin-left="${cm(p.marginLeftCm)}" fo:text-indent="0cm"` : "",
      p.border ? `fo:border-left="${p.border}" fo:border-right="none" fo:border-top="none" fo:border-bottom="none" fo:padding-left="0.2cm"` : "",
      p.background ? `fo:background-color="#${p.background}"` : "",
      p.keepNext ? 'fo:keep-with-next="always"' : "",
    ].filter(Boolean);
    return `<style:style style:name="${name}" style:family="paragraph" style:parent-style-name="${p.parent}"><style:paragraph-properties ${attrs.join(" ")}/></style:style>`;
  }

  private textPropsXml(t: TextProps): string {
    const attrs = [
      t.bold ? 'fo:font-weight="bold" style:font-weight-asian="bold" style:font-weight-complex="bold"' : "",
      t.italic ? 'fo:font-style="italic" style:font-style-asian="italic" style:font-style-complex="italic"' : "",
      t.underline ? 'style:text-underline-style="solid" style:text-underline-width="auto" style:text-underline-color="font-color"' : "",
      t.strike ? 'style:text-line-through-style="solid" style:text-line-through-type="single"' : "",
      t.mono ? 'style:font-name="Mono" fo:font-size="90%"' : "",
      t.position ? `style:text-position="${t.position} 58%"` : "",
      t.color ? `fo:color="#${t.color}"` : "",
      t.background ? `fo:background-color="#${t.background}"` : "",
    ].filter(Boolean);
    return `<style:text-properties ${attrs.join(" ")}/>`;
  }

  private listStyle(kinds: ListKind[], offsetCm = 0): string {
    const name = `L${this.listStyles.length + 1}`;
    const levels = Array.from({ length: MAX_LIST_LEVEL }, (_, i) => {
      const kind = kinds[i] ?? kinds[kinds.length - 1] ?? "bullet";
      const textPos = offsetCm + LIST_STEP_CM * (i + 2);
      const props = `<style:list-level-properties text:list-level-position-and-space-mode="label-alignment"><style:list-level-label-alignment text:label-followed-by="listtab" text:list-tab-stop-position="${cm(textPos)}" fo:text-indent="-${cm(LIST_STEP_CM)}" fo:margin-left="${cm(textPos)}"/></style:list-level-properties>`;
      if (kind === "bullet") {
        return `<text:list-level-style-bullet text:level="${i + 1}" text:bullet-char="${BULLETS[i % BULLETS.length]}">${props}</text:list-level-style-bullet>`;
      }
      if (kind === "task") {
        // No label: the checkbox is part of the text.
        return `<text:list-level-style-number text:level="${i + 1}" style:num-format="">${props}</text:list-level-style-number>`;
      }
      return `<text:list-level-style-number text:level="${i + 1}" style:num-suffix="." style:num-format="${ORDERED_FORMATS[i % ORDERED_FORMATS.length]}">${props}</text:list-level-style-number>`;
    });
    this.listStyles.push(`<text:list-style style:name="${name}">${levels.join("")}</text:list-style>`);
    return name;
  }

  // ── Blocks ────────────────────────────────────────────

  private blocks(nodes: DocNode[], env: Env): string {
    return nodes.map((n) => this.block(n, env)).join("");
  }

  private block(node: DocNode, env: Env): string {
    switch (node.type) {
      case "paragraph": {
        const style = this.pStyle({ parent: "Text_20_body", align: align(node.attrs?.textAlign) }, env);
        return `<text:p text:style-name="${style}">${this.inline(node.content ?? [], env)}</text:p>`;
      }

      case "heading": {
        const level = Math.min(Math.max(Number(node.attrs?.level) || 1, 1), 6);
        const style = this.pStyle({ parent: `Heading_20_${level}`, align: align(node.attrs?.textAlign) }, env);
        return `<text:h text:style-name="${style}" text:outline-level="${level}">${this.inline(node.content ?? [], env)}</text:h>`;
      }

      case "bulletList":
      case "orderedList":
      case "taskList":
        return this.list(node, env);

      case "blockquote":
        return this.blocks(node.content ?? [], {
          ...env,
          marginLeftCm: env.marginLeftCm + QUOTE_INDENT_CM,
          border: "0.06cm solid #999999",
          widthCm: env.widthCm - QUOTE_INDENT_CM,
        });

      case "callout": {
        const color = CALLOUT_COLORS[(node.attrs?.type as string) || "info"] ?? CALLOUT_COLORS.info!;
        return this.blocks(node.content ?? [], {
          ...env,
          marginLeftCm: env.marginLeftCm + QUOTE_INDENT_CM,
          border: `0.1cm solid #${color}`,
          background: "F8F8F8",
          widthCm: env.widthCm - QUOTE_INDENT_CM,
        });
      }

      case "codeBlock":
      case "mermaidDiagram":
      case "mathBlock": {
        const style = this.pStyle({ parent: "Preformatted_20_Text" }, env);
        return `<text:p text:style-name="${style}">${odfText(textOf(node).replace(/\n$/, ""), true)}</text:p>`;
      }

      case "table":
        // A list item cannot hold a table: keep its text instead of breaking the file.
        if (env.inList) return this.tableAsParagraphs(node, env);
        return this.table(node, env);

      case "image":
        return this.image(node, env);

      case "horizontalRule":
        return `<text:p text:style-name="${this.pStyle({ parent: "Horizontal_20_Line" }, env)}"/>`;

      case "pageBreak":
        this.pendingBreak = true;
        return "";

      case "footnoteContent": {
        if (this.footnotes.isReferenced(node)) return "";
        const index = Number(node.attrs?.index) || 1;
        return footnoteParagraphs(node)
          .map((inline, i) => {
            const style = this.pStyle({ parent: "Text_20_body" }, env);
            const label = i === 0 ? this.span(`${index}. `, { position: "super" }) : "";
            return `<text:p text:style-name="${style}">${label}${this.inline(inline, env)}</text:p>`;
          })
          .join("");
      }

      case "layoutRow":
      case "layoutColumn":
        return this.blocks(node.content ?? [], env);

      default:
        if (!node.content) return "";
        if (node.content.some((c) => c.type === "text" || c.type === "hardBreak")) {
          return `<text:p text:style-name="${this.pStyle({ parent: "Text_20_body" }, env)}">${this.inline(node.content, env)}</text:p>`;
        }
        return this.blocks(node.content, env);
    }
  }

  /** The kind of list found first at each depth, so one style can describe them all. */
  private listKinds(node: DocNode, depth = 0, kinds: ListKind[] = []): ListKind[] {
    const kind = LIST_KIND[node.type];
    if (kind) {
      kinds[depth] ??= kind;
      for (const item of node.content ?? []) {
        for (const child of item.content ?? []) this.listKinds(child, depth + 1, kinds);
      }
    }
    return kinds;
  }

  private list(node: DocNode, env: Env, nested = false): string {
    // Nested lists inherit the outer list's style, which knows every level.
    const style = nested ? "" : ` text:style-name="${this.listStyle(this.listKinds(node), env.marginLeftCm)}"`;
    const itemEnv: Env = { ...env, inList: true };
    const start = Number(node.attrs?.start);
    const items = (node.content ?? []).map((item, index) => {
      let first = true;
      const inner = (item.content ?? [])
        .map((child) => {
          if (LIST_KIND[child.type]) {
            first = false;
            return this.list(child, itemEnv, true);
          }
          if (child.type === "paragraph" && first && node.type === "taskList") {
            first = false;
            const box = item.attrs?.checked === true ? "☑ " : "☐ ";
            const pStyle = this.pStyle({ parent: "Text_20_body", align: align(child.attrs?.textAlign) }, itemEnv);
            return `<text:p text:style-name="${pStyle}">${esc(box)}${this.inline(child.content ?? [], itemEnv)}</text:p>`;
          }
          first = false;
          return this.block(child, itemEnv);
        })
        .join("");
      const startAttr =
        index === 0 && node.type === "orderedList" && Number.isFinite(start) && start > 1
          ? ` text:start-value="${start}"`
          : "";
      return `<text:list-item${startAttr}>${inner || "<text:p/>"}</text:list-item>`;
    });
    return `<text:list${style}>${items.join("")}</text:list>`;
  }

  private tableAsParagraphs(node: DocNode, env: Env): string {
    return (node.content ?? [])
      .map((row) => {
        const text = (row.content ?? []).map((cell) => esc(textOf(cell))).join(" | ");
        return `<text:p text:style-name="${this.pStyle({ parent: "Text_20_body" }, env)}">${text}</text:p>`;
      })
      .join("");
  }

  private table(node: DocNode, env: Env): string {
    const rowNodes = (node.content ?? []).filter((r) => r.type === "tableRow");
    if (rowNodes.length === 0) return "";
    const n = ++this.tableCount;
    const name = `Table${n}`;

    // Column widths, as in the DOCX writer: TipTap pixel widths scaled to the column.
    const pixelWidths: (number | null)[] = [];
    for (const cell of rowNodes[0]!.content ?? []) {
      const span = Math.max(1, Number(cell.attrs?.colspan) || 1);
      const widths = Array.isArray(cell.attrs?.colwidth) ? (cell.attrs.colwidth as unknown[]) : [];
      for (let i = 0; i < span; i++) {
        const w = Number(widths[i]);
        pixelWidths.push(Number.isFinite(w) && w > 0 ? w : null);
      }
    }
    // Rows may be wider than the first one; the grid must fit the widest.
    let columns = pixelWidths.length;
    for (const row of rowNodes) {
      const width = (row.content ?? []).reduce((sum, c) => sum + Math.max(1, Number(c.attrs?.colspan) || 1), 0);
      columns = Math.max(columns, width);
    }
    columns = Math.max(1, columns);
    while (pixelWidths.length < columns) pixelWidths.push(null);
    const known = pixelWidths.filter((w): w is number => w !== null);
    const fallback = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 1;
    const raw = pixelWidths.map((w) => w ?? fallback);
    const total = raw.reduce((a, b) => a + b, 0);
    const tableWidth = Math.max(2.5, env.widthCm);
    const widths = raw.map((w) => (w / total) * tableWidth);

    const tableProps = [
      `style:width="${cm(tableWidth)}"`,
      'table:align="left"',
      env.marginLeftCm ? `fo:margin-left="${cm(env.marginLeftCm)}"` : "",
      'fo:margin-bottom="0.2cm"',
      this.pendingBreak ? 'fo:break-before="page"' : "",
    ].filter(Boolean);
    this.pendingBreak = false;
    this.extraStyles.push(
      `<style:style style:name="${name}" style:family="table"><style:table-properties ${tableProps.join(" ")}/></style:style>`,
      ...widths.map(
        (w, i) =>
          `<style:style style:name="${name}.C${i + 1}" style:family="table-column"><style:table-column-properties style:column-width="${cm(w)}"/></style:style>`,
      ),
    );

    // Grid of positions already taken by row spans from rows above.
    const covered: boolean[][] = rowNodes.map(() => new Array<boolean>(columns).fill(false));
    const rowXml = rowNodes.map((row, r) => {
      const cells = (row.content ?? []).filter((c) => c.type === "tableCell" || c.type === "tableHeader");
      const header = cells.length > 0 && cells.every((c) => c.type === "tableHeader");
      let col = 0;
      let xml = "";
      const skipCovered = () => {
        while (col < columns && covered[r]![col]) {
          xml += "<table:covered-table-cell/>";
          col++;
        }
      };
      for (const cell of cells) {
        skipCovered();
        if (col >= columns) break;
        const colspan = Math.min(Math.max(1, Number(cell.attrs?.colspan) || 1), columns - col);
        const rowspan = Math.min(Math.max(1, Number(cell.attrs?.rowspan) || 1), rowNodes.length - r);
        for (let dr = 0; dr < rowspan; dr++) {
          for (let dc = 0; dc < colspan; dc++) if (dr > 0 || dc > 0) covered[r + dr]![col + dc] = true;
        }
        const isHead = cell.type === "tableHeader";
        const cellWidth = widths.slice(col, col + colspan).reduce((a, b) => a + b, 0);
        const content = this.blocks(cell.content ?? [], {
          marginLeftCm: 0,
          widthCm: Math.max(1, cellWidth - 0.2),
          bold: isHead || undefined,
        });
        const spans =
          (colspan > 1 ? ` table:number-columns-spanned="${colspan}"` : "") +
          (rowspan > 1 ? ` table:number-rows-spanned="${rowspan}"` : "");
        xml += `<table:table-cell table:style-name="${isHead ? "CellHead" : "Cell"}" office:value-type="string"${spans}>${content || "<text:p/>"}</table:table-cell>`;
        // The cells a column span swallows follow it as covered cells.
        for (let dc = 1; dc < colspan; dc++) xml += "<table:covered-table-cell/>";
        col += colspan;
      }
      while (col < columns) {
        xml += covered[r]![col] ? "<table:covered-table-cell/>" : '<table:table-cell table:style-name="Cell" office:value-type="string"><text:p/></table:table-cell>';
        col++;
      }
      return { header, xml: `<table:table-row>${xml}</table:table-row>` };
    });

    let headerCount = 0;
    while (headerCount < rowXml.length && rowXml[headerCount]!.header) headerCount++;
    const head = headerCount
      ? `<table:table-header-rows>${rowXml.slice(0, headerCount).map((r) => r.xml).join("")}</table:table-header-rows>`
      : "";
    const bodyRows = rowXml.slice(headerCount).map((r) => r.xml).join("");
    const cols = widths.map((_, i) => `<table:table-column table:style-name="${name}.C${i + 1}"/>`).join("");
    return `<table:table table:name="${name}" table:style-name="${name}">${cols}${head}${bodyRows}</table:table>`;
  }

  private image(node: DocNode, env: Env): string {
    const src = node.attrs?.src as string | undefined;
    const image = src ? this.opts.images?.get(src) : undefined;
    const caption = (node.attrs?.caption as string) || "";
    if (!image) {
      const style = this.pStyle({ parent: "Text_20_body", align: "center" }, env);
      return `<text:p text:style-name="${style}">${this.span(imagePlaceholder(node), { italic: true, color: "888888" })}</text:p>`;
    }
    let path = this.pictures.get(image);
    if (!path) {
      path = `Pictures/image${this.pictures.size + 1}.${image.type}`;
      this.pictures.set(image, path);
    }
    const size = imageDisplaySize(node, image, (env.widthCm / 2.54) * 96);
    const alt = (node.attrs?.alt as string) || caption;
    const frame =
      `<draw:frame draw:style-name="Frame" draw:name="Image${++this.frameCount}" text:anchor-type="as-char" ` +
      `svg:width="${cm(pxToCm(size.width))}" svg:height="${cm(pxToCm(size.height))}" draw:z-index="0">` +
      `<draw:image xlink:href="${path}" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad"/>` +
      (alt ? `<svg:title>${esc(alt)}</svg:title><svg:desc>${esc(alt)}</svg:desc>` : "") +
      `</draw:frame>`;
    const style = this.pStyle({ parent: "Text_20_body", align: "center", keepNext: Boolean(caption) || undefined }, env);
    const captionXml = caption ? `<text:p text:style-name="${this.pStyle({ parent: "Caption" }, env)}">${odfText(caption)}</text:p>` : "";
    return `<text:p text:style-name="${style}">${frame}</text:p>${captionXml}`;
  }

  // ── Inline ────────────────────────────────────────────

  private span(text: string, props: TextProps, raw = false): string {
    const body = raw ? text : odfText(text);
    const style = this.tStyle(props);
    return style ? `<text:span text:style-name="${style}">${body}</text:span>` : body;
  }

  private inline(nodes: DocNode[], env: Env, inNote = false): string {
    let out = "";
    let link: { href: string; xml: string } | null = null;
    const flush = () => {
      if (link) {
        out += `<text:a xlink:type="simple" xlink:href="${esc(link.href)}" text:style-name="Internet_20_link" text:visited-style-name="Internet_20_link">${link.xml}</text:a>`;
      }
      link = null;
    };
    for (const node of nodes) {
      const href = node.marks?.find((m) => m.type === "link")?.attrs?.href;
      const target = typeof href === "string" && href && !href.startsWith("#") ? href : null;
      if (!target || target !== (link as { href: string } | null)?.href) flush();
      const xml = this.inlineNode(node, env, inNote);
      if (target) {
        link ??= { href: target, xml: "" };
        link.xml += xml;
      } else out += xml;
    }
    flush();
    return out;
  }

  private inlineNode(node: DocNode, env: Env, inNote: boolean): string {
    switch (node.type) {
      case "text":
        return node.text ? this.span(node.text, this.textProps(node, env)) : "";
      case "hardBreak":
        return "<text:line-break/>";
      case "variable": {
        const key = (node.attrs?.key as string) || "";
        return this.span(this.opts.variables?.[key] ?? `{{${key}}}`, this.textProps(node, env));
      }
      case "mathInline":
        return this.span(textOf(node), { mono: true });
      case "footnoteRef": {
        const note = inNote ? null : this.footnotes.take(node);
        if (!note) return this.span(String(node.attrs?.index ?? ""), { position: "super" });
        if (!note.first) return this.span(String(note.number), { position: "super" });
        const body = footnoteParagraphs(note.content)
          .map((inline) => `<text:p text:style-name="Footnote">${this.inline(inline, { ...env, bold: undefined }, true)}</text:p>`)
          .join("");
        return `<text:note text:id="ftn${note.number}" text:note-class="footnote"><text:note-citation>${note.number}</text:note-citation><text:note-body>${body}</text:note-body></text:note>`;
      }
      default:
        return node.content ? this.inline(node.content, env, inNote) : "";
    }
  }

  private textProps(node: DocNode, env: Env): TextProps {
    const t: TextProps = env.bold ? { bold: true } : {};
    for (const mark of node.marks ?? []) {
      switch (mark.type) {
        case "bold":
          t.bold = true;
          break;
        case "italic":
          t.italic = true;
          break;
        case "underline":
          t.underline = true;
          break;
        case "strike":
          t.strike = true;
          break;
        case "code":
          t.mono = true;
          break;
        case "superscript":
          t.position = "super";
          break;
        case "subscript":
          t.position = "sub";
          break;
        case "highlight":
          t.background = parseCssColor(mark.attrs?.color) ?? "FFFF00";
          break;
        case "textStyle": {
          const color = parseCssColor(mark.attrs?.color);
          if (color) t.color = color;
          break;
        }
      }
    }
    return t;
  }

  // ── Package parts ─────────────────────────────────────

  private contentXml(body: string): string {
    const auto = [
      ...[...this.paraStyles.values()].map(({ name, props }) => this.paraStyleXml(name, props)),
      ...[...this.textStyles.values()].map(
        ({ name, props }) => `<style:style style:name="${name}" style:family="text">${this.textPropsXml(props)}</style:style>`,
      ),
      ...this.extraStyles,
      ...this.listStyles,
      // Writer only applies cell styles found among the automatic ones.
      ...(this.tableCount
        ? [
            `<style:style style:name="Cell" style:family="table-cell"><style:table-cell-properties fo:padding="0.1cm" fo:border="0.5pt solid #000000"/></style:style>`,
            `<style:style style:name="CellHead" style:family="table-cell"><style:table-cell-properties fo:padding="0.1cm" fo:border="0.5pt solid #000000" fo:background-color="#F2F2F2"/></style:style>`,
          ]
        : []),
    ].join("");
    return (
      `<?xml version="1.0" encoding="UTF-8"?>` +
      `<office:document-content ${NS} office:version="1.2">` +
      `<office:font-face-decls>${this.fontFaces()}</office:font-face-decls>` +
      `<office:automatic-styles>${auto}</office:automatic-styles>` +
      `<office:body><office:text>${body}</office:text></office:body>` +
      `</office:document-content>`
    );
  }

  private fontFaces(): string {
    const faces = new Map<string, string>([
      ["Body", this.opts.bodyFont ?? this.preset.bodyFont],
      ["Heading", this.preset.headingFont],
      ["Mono", this.preset.monoFont],
    ]);
    return [...faces]
      .map(([name, family]) => `<style:font-face style:name="${name}" svg:font-family="${esc(`'${family}'`)}"${name === "Mono" ? ' style:font-pitch="fixed"' : ""}/>`)
      .join("");
  }

  private stylesXml(): string {
    const lang = languageTag(this.opts.language);
    const langAttrs = lang ? ` fo:language="${lang.language}" fo:country="${lang.country}"` : "";
    const size = this.opts.fontSizePt ?? 11;
    const lineHeight = `${Math.round(lineHeightFactor(this.opts.lineSpacing) * 100)}%`;
    const margin = cm(twipsToCm(marginTwips(this.opts.margins)));
    const color = `#${this.preset.headingColor}`;
    const headings = HEADING_SIZES_PT.map((pt, i) => {
      const level = i + 1;
      const italic = level >= 5 ? ' fo:font-style="italic"' : "";
      const weight = level === 6 ? "normal" : "bold";
      const [before, after] = [[0.64, 0.28], [0.49, 0.21], [0.39, 0.18], [0.32, 0.14], [0.28, 0.14], [0.28, 0.14]][i]!;
      return (
        `<style:style style:name="Heading_20_${level}" style:display-name="Heading ${level}" style:family="paragraph" style:parent-style-name="Heading" style:next-style-name="Text_20_body" style:default-outline-level="${level}" style:class="text">` +
        `<style:paragraph-properties fo:margin-top="${before}cm" fo:margin-bottom="${after}cm"/>` +
        `<style:text-properties fo:font-size="${pt}pt" fo:font-weight="${weight}" style:font-weight-asian="${weight}" style:font-weight-complex="${weight}"${italic}/></style:style>`
      );
    }).join("");
    const pageNumbers = this.opts.pageNumbers
      ? `<style:footer><text:p text:style-name="Footer"><text:page-number text:select-page="current">1</text:page-number></text:p></style:footer>`
      : "";
    const footerAlign = this.opts.pageNumbers === "bottomRight" ? "end" : "center";
    const outline = Array.from(
      { length: 10 },
      (_, i) =>
        `<text:outline-level-style text:level="${i + 1}" style:num-format=""><style:list-level-properties text:list-level-position-and-space-mode="label-alignment"><style:list-level-label-alignment text:label-followed-by="nothing"/></style:list-level-properties></text:outline-level-style>`,
    ).join("");

    return (
      `<?xml version="1.0" encoding="UTF-8"?>` +
      `<office:document-styles ${NS} office:version="1.2">` +
      `<office:font-face-decls>${this.fontFaces()}</office:font-face-decls>` +
      `<office:styles>` +
      `<style:default-style style:family="paragraph"><style:paragraph-properties style:writing-mode="page"/>` +
      `<style:text-properties style:font-name="Body" fo:font-size="${size}pt"${langAttrs} fo:hyphenate="false"/></style:default-style>` +
      `<style:default-style style:family="graphic"><style:graphic-properties style:wrap="none"/></style:default-style>` +
      `<style:style style:name="Standard" style:family="paragraph" style:class="text"/>` +
      `<style:style style:name="Text_20_body" style:display-name="Text body" style:family="paragraph" style:parent-style-name="Standard" style:class="text">` +
      `<style:paragraph-properties fo:margin-top="0cm" fo:margin-bottom="0.212cm" fo:line-height="${lineHeight}"/></style:style>` +
      `<style:style style:name="Heading" style:family="paragraph" style:parent-style-name="Standard" style:next-style-name="Text_20_body" style:class="text">` +
      `<style:paragraph-properties fo:keep-with-next="always"/>` +
      `<style:text-properties style:font-name="Heading" fo:color="${color}"/></style:style>` +
      headings +
      `<style:style style:name="Preformatted_20_Text" style:display-name="Preformatted Text" style:family="paragraph" style:parent-style-name="Standard" style:class="html">` +
      `<style:paragraph-properties fo:margin-top="0.1cm" fo:margin-bottom="0.3cm" fo:padding="0.15cm" fo:background-color="#F5F5F5"/>` +
      `<style:text-properties style:font-name="Mono" fo:font-size="${Math.round(size * 0.9 * 10) / 10}pt"/></style:style>` +
      `<style:style style:name="Table_20_Contents" style:display-name="Table Contents" style:family="paragraph" style:parent-style-name="Standard" style:class="extra"/>` +
      `<style:style style:name="Caption" style:family="paragraph" style:parent-style-name="Standard" style:class="extra">` +
      `<style:paragraph-properties fo:text-align="center" fo:margin-top="0.1cm" fo:margin-bottom="0.35cm"/>` +
      `<style:text-properties fo:font-size="${Math.max(8, size - 2)}pt" fo:font-style="italic" fo:color="#555555"/></style:style>` +
      `<style:style style:name="Footnote" style:family="paragraph" style:parent-style-name="Standard" style:class="extra">` +
      `<style:paragraph-properties fo:margin-left="0.4cm" fo:text-indent="-0.4cm"/>` +
      `<style:text-properties fo:font-size="${Math.max(8, size - 1)}pt"/></style:style>` +
      `<style:style style:name="Horizontal_20_Line" style:display-name="Horizontal Line" style:family="paragraph" style:parent-style-name="Standard" style:class="html">` +
      `<style:paragraph-properties fo:margin-top="0.2cm" fo:margin-bottom="0.4cm" fo:border-bottom="0.02cm solid #BFBFBF" fo:padding="0cm"/>` +
      `<style:text-properties fo:font-size="6pt"/></style:style>` +
      `<style:style style:name="Footer" style:family="paragraph" style:parent-style-name="Standard" style:class="extra">` +
      `<style:paragraph-properties fo:text-align="${footerAlign}"/></style:style>` +
      `<style:style style:name="Internet_20_link" style:display-name="Internet link" style:family="text">` +
      `<style:text-properties fo:color="#0563C1" style:text-underline-style="solid" style:text-underline-width="auto" style:text-underline-color="font-color"/></style:style>` +
      `<style:style style:name="Frame" style:family="graphic"><style:graphic-properties style:vertical-pos="top" style:vertical-rel="baseline" fo:border="none"/></style:style>` +
      `<text:outline-style style:name="Outline">${outline}</text:outline-style>` +
      `<text:notes-configuration text:note-class="footnote" style:num-format="1" text:start-value="0" text:footnotes-position="page" text:start-numbering-at="document"/>` +
      `</office:styles>` +
      `<office:automatic-styles><style:page-layout style:name="pm1">` +
      `<style:page-layout-properties fo:page-width="21.001cm" fo:page-height="29.7cm" style:print-orientation="portrait" fo:margin-top="${margin}" fo:margin-bottom="${margin}" fo:margin-left="${margin}" fo:margin-right="${margin}"/>` +
      `<style:footer-style><style:header-footer-properties fo:min-height="0cm" fo:margin-top="0.4cm"/></style:footer-style>` +
      `</style:page-layout></office:automatic-styles>` +
      `<office:master-styles><style:master-page style:name="Standard" style:page-layout-name="pm1">${pageNumbers}</style:master-page></office:master-styles>` +
      `</office:document-styles>`
    );
  }

  private metaXml(): string {
    const lang = languageTag(this.opts.language);
    const now = new Date().toISOString().replace(/\.\d+Z$/, "");
    const author = this.opts.author ? esc(this.opts.author) : "";
    return (
      `<?xml version="1.0" encoding="UTF-8"?>` +
      `<office:document-meta ${NS} office:version="1.2"><office:meta>` +
      `<meta:generator>Lettera</meta:generator>` +
      `<dc:title>${esc(this.opts.title)}</dc:title>` +
      (lang ? `<dc:language>${lang.language}-${lang.country}</dc:language>` : "") +
      (author ? `<meta:initial-creator>${author}</meta:initial-creator><dc:creator>${author}</dc:creator>` : "") +
      `<meta:creation-date>${now}</meta:creation-date><dc:date>${now}</dc:date>` +
      `</office:meta></office:document-meta>`
    );
  }

  private manifestXml(): string {
    const entry = (path: string, type: string) =>
      `<manifest:file-entry manifest:full-path="${path}" manifest:media-type="${type}"/>`;
    return (
      `<?xml version="1.0" encoding="UTF-8"?>` +
      `<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">` +
      `<manifest:file-entry manifest:full-path="/" manifest:version="1.2" manifest:media-type="application/vnd.oasis.opendocument.text"/>` +
      entry("content.xml", "text/xml") +
      entry("styles.xml", "text/xml") +
      entry("meta.xml", "text/xml") +
      [...this.pictures].map(([image, path]) => entry(path, MIME_BY_TYPE[image.type])).join("") +
      `</manifest:manifest>`
    );
  }
}

function align(value: unknown): string | undefined {
  switch (value) {
    case "center":
      return "center";
    case "right":
      return "end";
    case "justify":
      return "justify";
    default:
      return undefined;
  }
}

export async function buildOdt(doc: DocNode, opts: DocumentExportOptions): Promise<Uint8Array> {
  return new OdtWriter(doc, opts).build();
}
