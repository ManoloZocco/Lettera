import TurndownService from "turndown";
import { marked } from "marked";
import { toLocalFileUrl } from "@/lib/local-file-url";
import { sanitizeHtml } from "./sanitize";

// --- HTML → Markdown (for saving) ---

const turndown = new TurndownService({
  headingStyle: "atx",
  hr: "---",
  bulletListMarker: "-",
  codeBlockStyle: "fenced",
  fence: "```",
  emDelimiter: "*",
  strongDelimiter: "**",
  linkStyle: "inlined",
  blankReplacement: (_content, node) => {
    if (node.nodeName === "SPAN" && node.getAttribute("data-type") === "variable") {
      const key = (node as HTMLElement).getAttribute("data-key") || "";
      return `{{${key}}}`;
    }
    return (node as any).isBlock ? "\n\n" : "";
  }
});

// Task list items
turndown.addRule("taskListItem", {
  filter: (node) => {
    return (
      node.nodeName === "LI" &&
      node.parentElement?.getAttribute("data-type") === "taskList"
    );
  },
  replacement: (content, node) => {
    const checkbox = (node as HTMLElement).querySelector(
      'input[type="checkbox"]'
    );
    const checked = checkbox?.hasAttribute("checked") ?? false;
    const prefix = checked ? "- [x] " : "- [ ] ";
    return prefix + content.trim() + "\n";
  },
});

// Variables
turndown.addRule("variable", {
  filter: (node) => {
    return (
      node.nodeName === "SPAN" &&
      node.getAttribute("data-type") === "variable"
    );
  },
  replacement: (_content, node) => {
    const key = (node as HTMLElement).getAttribute("data-key") || "";
    return `{{${key}}}`;
  },
});

// Strikethrough
turndown.addRule("strikethrough", {
  filter: ["s", "del"],
  replacement: (content) => `~~${content}~~`,
});

// Highlight/mark
turndown.addRule("highlight", {
  filter: "mark",
  replacement: (content) => `==${content}==`,
});

// Layout Row
turndown.addRule("layoutRow", {
  filter: (node) => {
    return (
      node.nodeName === "DIV" &&
      node.getAttribute("data-type") === "layout-row"
    );
  },
  replacement: (content) => {
    return `\n::: layout-row\n${content.trim()}\n:::\n\n`;
  },
});

// Layout Column
turndown.addRule("layoutColumn", {
  filter: (node) => {
    return (
      node.nodeName === "DIV" &&
      node.getAttribute("data-type") === "layout-column"
    );
  },
  replacement: (content, node) => {
    const width = (node as HTMLElement).getAttribute("data-width");
    const widthAttr = width ? ` {width="${width}"}` : "";
    return `\n::: layout-column${widthAttr}\n${content.trim()}\n:::\n\n`;
  },
});

// Callout blocks
turndown.addRule("callout", {
  filter: (node) => {
    return (
      node.nodeName === "DIV" &&
      node.getAttribute("data-type") === "callout"
    );
  },
  replacement: (content, node) => {
    const type =
      (node as HTMLElement).getAttribute("data-callout-type") || "info";
    return `\n> [!${type}]\n> ${content.trim().replace(/\n/g, "\n> ")}\n\n`;
  },
});

// Mermaid diagrams — use raw textContent to preserve diagram source
turndown.addRule("mermaidDiagram", {
  filter: (node) => {
    return (
      node.nodeName === "DIV" &&
      node.getAttribute("data-type") === "mermaid-diagram"
    );
  },
  replacement: (_content, node) => {
    const el = node as HTMLElement;
    const code = el.querySelector("code");
    const source = (code ?? el).textContent?.trim() ?? "";
    return `\n\`\`\`mermaid\n${source}\n\`\`\`\n\n`;
  },
});

// Math blocks — use raw textContent to preserve LaTeX backslashes
turndown.addRule("mathBlock", {
  filter: (node) => {
    return (
      node.nodeName === "DIV" &&
      node.getAttribute("data-type") === "math-block"
    );
  },
  replacement: (_content, node) => {
    // Extract raw LaTeX from the DOM node to avoid Turndown escaping backslashes
    const el = node as HTMLElement;
    const code = el.querySelector("code");
    const latex = (code ?? el).textContent?.trim() ?? "";
    return `\n$$\n${latex}\n$$\n\n`;
  },
});

// Math inline — use raw textContent to preserve LaTeX backslashes
turndown.addRule("mathInline", {
  filter: (node) => {
    return (
      node.nodeName === "SPAN" &&
      node.getAttribute("data-type") === "math-inline"
    );
  },
  replacement: (_content, node) => {
    const latex = (node as HTMLElement).textContent?.trim() ?? "";
    return `$${latex}$`;
  },
});

// Footnote references
turndown.addRule("footnoteRef", {
  filter: (node) => {
    return (
      node.nodeName === "SUP" && node.hasAttribute("data-footnote-ref")
    );
  },
  replacement: (_content, node) => {
    const index = (node as HTMLElement).textContent || "1";
    return `[^${index}]`;
  },
});

// Footnote content
turndown.addRule("footnoteContent", {
  filter: (node) => {
    return (
      node.nodeName === "DIV" && node.hasAttribute("data-footnote-content")
    );
  },
  replacement: (content, node) => {
    const el = node as HTMLElement;
    const backRef = el.querySelector(".lettera-footnote-back");
    const index = backRef?.textContent?.replace(/\.\s*$/, "").trim() || "1";
    // Remove the back-reference text from content
    const textEl = el.querySelector(".lettera-footnote-text");
    const text = textEl?.textContent?.trim() || content.trim();
    return `\n[^${index}]: ${text}\n`;
  },
});

// Superscript
turndown.addRule("superscript", {
  filter: (node) => {
    return node.nodeName === "SUP" && !node.hasAttribute("data-footnote-ref");
  },
  replacement: (content) => `^${content}^`,
});

// Subscript
turndown.addRule("subscript", {
  filter: "sub",
  replacement: (content) => `~${content}~`,
});

// Underline
turndown.addRule("underline", {
  filter: "u",
  replacement: (content) => `<u>${content}</u>`,
});

// GFM Tables: serialize <table> → pipe-table markdown
// We handle the full <table> in one rule to keep header-separator-body together.
turndown.addRule("gfmTable", {
  filter: "table",
  replacement: (_content, node) => {
    const el = node as HTMLElement;
    const rows = Array.from(el.querySelectorAll("tr"));
    if (rows.length === 0) return "";

    const matrix: string[][] = [];
    for (const row of rows) {
      const cells = Array.from(row.querySelectorAll("th, td"));
      matrix.push(
        cells.map((c) => {
          // Use turndown to convert cell HTML → inline markdown
          const cellMd = turndown.turndown(c.innerHTML).replace(/\n/g, " ").trim();
          return cellMd;
        }),
      );
    }

    // Ensure all rows have the same column count
    const colCount = Math.max(...matrix.map((r) => r.length));
    for (const row of matrix) {
      while (row.length < colCount) row.push("");
    }

    // Calculate column widths for alignment
    const widths: number[] = [];
    for (let c = 0; c < colCount; c++) {
      widths.push(Math.max(3, ...matrix.map((r) => (r[c] ?? "").length)));
    }

    const formatRow = (row: string[]) =>
      "| " + row.map((cell, i) => cell.padEnd(widths[i]!)).join(" | ") + " |";

    // Detect header: if first row uses <th> cells
    const firstRowCells = rows[0]!.querySelectorAll("th, td");
    const hasHeader = firstRowCells.length > 0 && firstRowCells[0]!.nodeName === "TH";

    const lines: string[] = [];
    if (hasHeader && matrix.length >= 1) {
      lines.push(formatRow(matrix[0]!));
      lines.push("| " + widths.map((w) => "-".repeat(w)).join(" | ") + " |");
      for (let i = 1; i < matrix.length; i++) {
        lines.push(formatRow(matrix[i]!));
      }
    } else {
      // No header — create an empty header row for valid GFM
      const emptyHeader = new Array(colCount).fill("");
      lines.push(formatRow(emptyHeader));
      lines.push("| " + widths.map((w) => "-".repeat(w)).join(" | ") + " |");
      for (const row of matrix) {
        lines.push(formatRow(row));
      }
    }

    return "\n\n" + lines.join("\n") + "\n\n";
  },
});

// Prevent turndown from processing table sub-elements individually
// (they are handled by the gfmTable rule above)
turndown.addRule("tableSection", {
  filter: ["thead", "tbody", "tfoot", "tr", "th", "td", "caption", "colgroup", "col"],
  replacement: () => "",
});

// Images: serialize with relative src + metadata as JSON comment
turndown.addRule("imageWithMetadata", {
  filter: "img",
  replacement: (_content, node) => {
    const el = node as HTMLElement;
    const src = el.getAttribute("data-relative-src") || el.getAttribute("src") || "";
    const alt = el.getAttribute("alt") || "";
    const title = el.getAttribute("title");

    // Build base markdown image
    const imgMd = title
      ? `![${alt}](${src} "${title}")`
      : `![${alt}](${src})`;

    // Collect metadata for JSON comment
    const meta: Record<string, string | number | boolean> = {};
    const w = el.getAttribute("data-width");
    if (w) meta.width = Number(w);
    const wp = el.getAttribute("data-width-preset");
    if (wp) meta.widthPreset = wp;
    const cap = el.getAttribute("data-caption");
    if (cap) meta.caption = cap;
    if (el.getAttribute("data-placeholder") === "true") {
      meta.placeholder = true;
      const phW = el.getAttribute("data-ph-width");
      if (phW) meta.phWidth = Number(phW);
      const phH = el.getAttribute("data-ph-height");
      if (phH) meta.phHeight = Number(phH);
    }

    if (Object.keys(meta).length === 0) return imgMd;
    return `${imgMd}<!-- img:${JSON.stringify(meta)} -->`;
  },
});

export function htmlToMarkdown(html: string): string {
  if (!html || html === "<p></p>") return "";
  return turndown.turndown(html);
}

// --- Markdown → HTML (for loading) ---

// --- HTML escaping for safe rendering ---

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

// Configure marked for our extensions
marked.use({
  renderer: {
    // Intercept fenced code blocks with lang "mermaid" → emit diagram div
    code({ text, lang }: { text: string; lang?: string | undefined }) {
      if (lang === "mermaid") {
        return `<div data-type="mermaid-diagram" class="lettera-mermaid-diagram"><pre><code>${escapeHtml(text)}</code></pre></div>\n`;
      }
      // Default: return false to let marked handle it
      return false;
    },
  },
  extensions: [
    // Callout blocks: > [!type]
    {
      name: "callout",
      level: "block",
      start(src: string) {
        return src.match(/^> \[!/)?.index;
      },
      tokenizer(src: string) {
        const match = src.match(
          /^> \[!(info|warning|error|success|note|tip|caution|important)\]\n((?:> .*(?:\n|$))*)/
        );
        if (match) {
          const content = match[2]!.replace(/^> ?/gm, "").trim();
          const token = {
            type: "callout",
            raw: match[0],
            calloutType: match[1],
            text: content,
            tokens: [] as ReturnType<typeof marked.Lexer.prototype.inlineTokens>,
          };
          // Parse inline tokens so bold/italic/code/math render inside callouts
          (this as any).lexer.inlineTokens(content, token.tokens);
          return token;
        }
        return undefined;
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      renderer(token: any) {
        const body = (this as any).parser.parseInline(token.tokens);
        return `<div data-type="callout" class="lettera-callout" data-callout-type="${token.calloutType}"><p>${body}</p></div>\n`;
      },
    },
    // Math blocks: $$...$$
    {
      name: "mathBlock",
      level: "block",
      start(src: string) {
        return src.match(/^\$\$/)?.index;
      },
      tokenizer(src: string) {
        const match = src.match(/^\$\$\n([\s\S]*?)\n\$\$/);
        if (match) {
          return {
            type: "mathBlock",
            raw: match[0],
            text: match[1]!.trim(),
          };
        }
        return undefined;
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      renderer(token: any) {
        return `<div data-type="math-block" class="lettera-math-block">${escapeHtml(token.text)}</div>\n`;
      },
    },
    // Inline math: $...$
    {
      name: "mathInline",
      level: "inline",
      start(src: string) {
        return src.match(/\$/)?.index;
      },
      tokenizer(src: string) {
        // Match $...$ but not $$...$$ (block) and not escaped \$
        const match = src.match(/^\$([^$\n]+?)\$/);
        if (match) {
          return {
            type: "mathInline",
            raw: match[0],
            text: match[1],
          };
        }
        return undefined;
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      renderer(token: any) {
        return `<span data-type="math-inline" class="lettera-math-inline">${escapeHtml(token.text)}</span>`;
      },
    },
    // Highlight: ==text==
    {
      name: "highlight",
      level: "inline",
      start(src: string) {
        return src.match(/==/)?.index;
      },
      tokenizer(src: string) {
        const match = src.match(/^==([^=]+)==/);
        if (match) {
          const token = {
            type: "highlight",
            raw: match[0],
            text: match[1]!,
            tokens: [] as ReturnType<typeof marked.Lexer.prototype.inlineTokens>,
          };
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (this as any).lexer.inlineTokens(token.text, token.tokens);
          return token;
        }
        return undefined;
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      renderer(token: any) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return `<mark>${(this as any).parser.parseInline(token.tokens)}</mark>`;
      },
    },
    // Superscript: ^text^
    {
      name: "superscript",
      level: "inline",
      start(src: string) {
        return src.match(/\^/)?.index;
      },
      tokenizer(src: string) {
        // Match ^text^ but not ^^, not ^^ at start, and don't match inside math $...$
        const match = src.match(/^\^([^^\s]+?)\^/);
        if (match) {
          return {
            type: "superscript",
            raw: match[0],
            text: match[1],
          };
        }
        return undefined;
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      renderer(token: any) {
        return `<sup>${escapeHtml(token.text)}</sup>`;
      },
    },
    // Subscript: ~text~
    {
      name: "subscript",
      level: "inline",
      start(src: string) {
        return src.match(/~/)?.index;
      },
      tokenizer(src: string) {
        // Match ~text~ but not ~~text~~ (strikethrough)
        const match = src.match(/^~([^~\s]+?)~(?!~)/);
        if (match) {
          return {
            type: "subscript",
            raw: match[0],
            text: match[1],
          };
        }
        return undefined;
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      renderer(token: any) {
        return `<sub>${escapeHtml(token.text)}</sub>`;
      },
    },
    // Footnote references: [^1]
    {
      name: "footnoteRef",
      level: "inline",
      start(src: string) {
        return src.match(/\[\^/)?.index;
      },
      tokenizer(src: string) {
        const match = src.match(/^\[\^(\d+)\](?!:)/);
        if (match) {
          return {
            type: "footnoteRef",
            raw: match[0],
            index: match[1],
          };
        }
        return undefined;
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      renderer(token: any) {
        const id = `fn-loaded-${escapeHtml(token.index)}`;
        return `<sup data-footnote-ref data-footnote-id="${id}" class="lettera-footnote-ref">${escapeHtml(token.index)}</sup>`;
      },
    },
    // Footnote definitions: [^1]: text
    // Must be registered before marked's built-in list tokenizer can
    // interpret "[^N]: text" as the start of an ordered list.
    {
      name: "footnoteDef",
      level: "block",
      start(src: string) {
        return src.match(/\[\^\d+\]:/)?.index;
      },
      tokenizer(src: string) {
        // Match [^N]: followed by text, consuming continuation lines
        // that are indented or part of the same paragraph
        const match = src.match(/^\[\^(\d+)\]:\s+([^\n]+(?:\n(?!\[\^\d+\]:|\n)[^\n]+)*)/);
        if (match) {
          return {
            type: "footnoteDef",
            raw: match[0],
            index: match[1],
            text: match[2]!.replace(/\n\s*/g, " ").trim(),
          };
        }
        return undefined;
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      renderer(token: any) {
        const id = `fn-loaded-${escapeHtml(token.index)}`;
        return `<div data-footnote-content data-footnote-id="${id}" class="lettera-footnote-content"><span class="lettera-footnote-back">${escapeHtml(token.index)}. </span><span class="lettera-footnote-text">${escapeHtml(token.text)}</span></div>\n`;
      },
    },
    // Variables: {{key}}
    {
      name: "variable",
      level: "inline",
      start(src: string) {
        return src.match(/\{\{/)?.index;
      },
      tokenizer(src: string) {
        const match = src.match(/^\{\{\s*([a-zA-Z0-9_-]+)\s*\}\}/);
        if (match) {
          return {
            type: "variable",
            raw: match[0],
            key: match[1]!,
          };
        }
        return undefined;
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      renderer(token: any) {
        return `<span data-type="variable" data-key="${escapeHtml(token.key)}"></span>`;
      },
    },
    // Layout Row: ::: layout-row
    {
      name: "layoutRow",
      level: "block",
      start(src: string) {
        return src.match(/:::/)?.index;
      },
      tokenizer(src: string) {
        const match = src.match(/^:::\s+layout-row[^\n]*\n/);
        if (!match) return undefined;

        const lines = src.split("\n");
        let depth = 0;
        let matchIndex = -1;

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i]!.trim();
          if (line.startsWith("::: layout-row")) {
            depth++;
          } else if (line.startsWith("::: layout-column")) {
            depth++;
          } else if (line === ":::") {
            depth--;
            if (depth === 0) {
              matchIndex = i;
              break;
            }
          }
        }

        if (matchIndex === -1) return undefined;

        const raw = lines.slice(0, matchIndex + 1).join("\n");
        const content = lines.slice(1, matchIndex).join("\n");

        const token = {
          type: "layoutRow",
          raw: raw,
          text: content,
          tokens: [] as any[],
        };

        (this as any).lexer.blockTokens(content, token.tokens);
        return token;
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      renderer(token: any) {
        const body = (this as any).parser.parse(token.tokens);
        return `<div data-type="layout-row">${body}</div>\n`;
      },
    },
    // Layout Column: ::: layout-column {width="50%"}
    {
      name: "layoutColumn",
      level: "block",
      start(src: string) {
        return src.match(/:::/)?.index;
      },
      tokenizer(src: string) {
        const match = src.match(/^:::\s+layout-column(?:\s+\{width="([^"]+)"\})?[^\n]*\n/);
        if (!match) return undefined;
        const width = match[1] || "";

        const lines = src.split("\n");
        let depth = 0;
        let matchIndex = -1;

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i]!.trim();
          if (line.startsWith("::: layout-row")) {
            depth++;
          } else if (line.startsWith("::: layout-column")) {
            depth++;
          } else if (line === ":::") {
            depth--;
            if (depth === 0) {
              matchIndex = i;
              break;
            }
          }
        }

        if (matchIndex === -1) return undefined;

        const raw = lines.slice(0, matchIndex + 1).join("\n");
        const content = lines.slice(1, matchIndex).join("\n");

        const token = {
          type: "layoutColumn",
          raw: raw,
          width: width,
          text: content,
          tokens: [] as any[],
        };

        (this as any).lexer.blockTokens(content, token.tokens);
        return token;
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      renderer(token: any) {
        const body = (this as any).parser.parse(token.tokens);
        const widthAttr = token.width ? ` data-width="${token.width}"` : "";
        return `<div data-type="layout-column"${widthAttr}>${body}</div>\n`;
      },
    },
  ],
});

export function extractFrontmatter(md: string): { frontmatter: string; body: string } {
  const match = md.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (match) {
    return { frontmatter: `---\n${match[1]!}\n---`, body: match[2]! };
  }
  return { frontmatter: "", body: md };
}

export function markdownToHtml(md: string): string {
  if (!md.trim()) return "";
  const rawHtml = marked.parse(md, { async: false }) as string;
  // Must run before sanitizeHtml: DOMPurify strips HTML comments unconditionally,
  // so the <!-- img:{...} --> metadata comment has to be consumed into data-*
  // attributes (which the sanitizer's allow-list preserves) before that happens.
  return sanitizeHtml(mergeImageMetadataComments(rawHtml));
}

/**
 * Sanitize HTML that is loaded verbatim into the editor/preview (i.e. a document
 * whose on-disk content is already HTML rather than Markdown). Passing it through
 * the same DOMPurify allow-list as generated Markdown ensures externally-authored
 * or tampered files cannot inject active content when rendered in the webview.
 */
export function sanitizeStoredHtml(html: string): string {
  if (!html.trim()) return "";
  return sanitizeHtml(html);
}

// --- File format detection ---

export function isMarkdownContent(content: string): boolean {
  // If it starts with HTML tags, it's likely HTML from a previous save
  const trimmed = content.trimStart();
  return !trimmed.startsWith("<");
}

// --- Image path resolution (for loading) ---

/**
 * Parses <!-- img:{...} --> metadata comments emitted by the `imageWithMetadata`
 * turndown rule and merges them into the preceding <img> tag as data-* attributes.
 * Must run on raw (pre-sanitize) HTML: DOMPurify strips HTML comments
 * unconditionally, so by the time sanitizeHtml() has run the comment is gone.
 */
function mergeImageMetadataComments(html: string): string {
  return html.replace(
    /(<img\s[^>]*>)\s*<!--\s*img:(.*?)-->/g,
    (_match, imgTag: string, jsonStr: string) => {
      try {
        const meta = JSON.parse(jsonStr.trim());
        let attrs = "";
        if (meta.width != null) attrs += ` data-width="${meta.width}"`;
        if (meta.widthPreset) attrs += ` data-width-preset="${meta.widthPreset}"`;
        if (meta.caption) attrs += ` data-caption="${meta.caption.replace(/"/g, "&quot;")}"`;
        if (meta.placeholder) {
          attrs += ` data-placeholder="true"`;
          if (meta.phWidth != null) attrs += ` data-ph-width="${meta.phWidth}"`;
          if (meta.phHeight != null) attrs += ` data-ph-height="${meta.phHeight}"`;
        }
        // Insert attrs before the closing >
        return imgTag.replace(/>$/, `${attrs}>`);
      } catch {
        // Invalid JSON — return original img without modification
        return imgTag;
      }
    }
  );
}

/**
 * Resolves relative image paths in HTML to localfile:// URLs for webview rendering.
 * Adds data-relative-src to preserve the original relative path for round-trip.
 *
 * Must run AFTER sanitizeHtml (i.e. on markdownToHtml's output, not before):
 * DOMPurify's URI-scheme allow-list doesn't recognize the custom localfile://
 * protocol and would strip the attribute if this ran first.
 *
 * @param html - The HTML string from markdownToHtml
 * @param docDir - The absolute directory of the current document
 */
export function resolveImagePaths(html: string, docDir: string): string {
  const sep = docDir.includes("/") ? "/" : "\\";

  const result = html.replace(
    /<img(\s[^>]*?)src="([^"]+)"([^>]*?)>/g,
    (_match, before: string, src: string, after: string) => {
      // Skip absolute URLs / data URIs / already-resolved protocol URLs
      if (/^(https?:|data:|blob:|asset:|localfile:)/.test(src)) {
        return `<img${before}src="${src}"${after}>`;
      }

      // Resolve relative path to absolute, then to localfile:// URL
      const absolutePath = [docDir, ...src.split("/")].join(sep);
      const localUrl = toLocalFileUrl(absolutePath);

      return `<img${before}src="${localUrl}" data-relative-src="${src}"${after}>`;
    }
  );

  return result;
}
