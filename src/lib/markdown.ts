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

// Math blocks
turndown.addRule("mathBlock", {
  filter: (node) => {
    return (
      node.nodeName === "DIV" &&
      node.getAttribute("data-type") === "math-block"
    );
  },
  replacement: (content) => {
    return `\n$$\n${content.trim()}\n$$\n\n`;
  },
});

// Math inline
turndown.addRule("mathInline", {
  filter: (node) => {
    return (
      node.nodeName === "SPAN" &&
      node.getAttribute("data-type") === "math-inline"
    );
  },
  replacement: (content) => `$${content.trim()}$`,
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
    const meta: Record<string, string | number> = {};
    const w = el.getAttribute("data-width");
    if (w) meta.width = Number(w);
    const wp = el.getAttribute("data-width-preset");
    if (wp) meta.widthPreset = wp;
    const cap = el.getAttribute("data-caption");
    if (cap) meta.caption = cap;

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
          /^> \[!(info|warning|error|success|note)\]\n((?:> .*(?:\n|$))*)/
        );
        if (match) {
          const content = match[2]!.replace(/^> ?/gm, "").trim();
          return {
            type: "callout",
            raw: match[0],
            calloutType: match[1],
            text: content,
          };
        }
        return undefined;
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      renderer(token: any) {
        return `<div data-type="callout" class="lettera-callout" data-callout-type="${token.calloutType}"><p>${escapeHtml(token.text)}</p></div>\n`;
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
        const match = src.match(/^\$([^\$\n]+?)\$/);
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
          return {
            type: "highlight",
            raw: match[0],
            text: match[1],
          };
        }
        return undefined;
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      renderer(token: any) {
        return `<mark>${escapeHtml(token.text)}</mark>`;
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
    {
      name: "footnoteDef",
      level: "block",
      start(src: string) {
        return src.match(/^\[\^\d+\]:/)?.index;
      },
      tokenizer(src: string) {
        const match = src.match(/^\[\^(\d+)\]:\s+(.*)/);
        if (match) {
          return {
            type: "footnoteDef",
            raw: match[0],
            index: match[1],
            text: match[2],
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
  ],
});

export function markdownToHtml(md: string): string {
  if (!md.trim()) return "";
  const rawHtml = marked.parse(md, { async: false }) as string;
  return sanitizeHtml(rawHtml);
}

// --- File format detection ---

export function isMarkdownContent(content: string): boolean {
  // If it starts with HTML tags, it's likely HTML from a previous save
  const trimmed = content.trimStart();
  return !trimmed.startsWith("<");
}

// --- Image path resolution (for loading) ---

/**
 * Resolves relative image paths in HTML to localfile:// URLs for webview rendering.
 * Adds data-relative-src to preserve the original relative path for round-trip.
 * Parses <!-- img:{...} --> metadata comments and applies as data attributes.
 *
 * @param html - The HTML string from markdownToHtml
 * @param docDir - The absolute directory of the current document
 */
export function resolveImagePaths(html: string, docDir: string): string {
  const sep = docDir.includes("/") ? "/" : "\\";

  // Step 1: Parse <!-- img:{...} --> comments and merge into preceding <img> tags
  let result = html.replace(
    /(<img\s[^>]*>)\s*<!--\s*img:(.*?)-->/g,
    (_match, imgTag: string, jsonStr: string) => {
      try {
        const meta = JSON.parse(jsonStr.trim());
        let attrs = "";
        if (meta.width != null) attrs += ` data-width="${meta.width}"`;
        if (meta.widthPreset) attrs += ` data-width-preset="${meta.widthPreset}"`;
        if (meta.caption) attrs += ` data-caption="${meta.caption.replace(/"/g, "&quot;")}"`;
        // Insert attrs before the closing >
        return imgTag.replace(/>$/, `${attrs}>`);
      } catch {
        // Invalid JSON — return original img without modification
        return imgTag;
      }
    }
  );

  // Step 2: Resolve relative src paths to localfile:// URLs
  result = result.replace(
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
