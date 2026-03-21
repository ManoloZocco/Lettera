import TurndownService from "turndown";
import mammoth from "mammoth";
import { parseRTF, toHTML } from "@jonahschulte/rtf-toolkit";
import { readFile as readBinaryFile, stat } from "@tauri-apps/plugin-fs";
import { readFile, writeBinaryFile, createDirectory, fileExists } from "@/lib/tauri";
import { parseOdt } from "@/lib/import-odt";

// ── Shared types ──────────────────────────────────────────

export interface ExtractedImage {
  filename: string;
  data: Uint8Array;
}

export interface ParseResult {
  html: string;
  images: ExtractedImage[];
  warnings: string[];
}

export interface ImportResult {
  markdown: string;
  title: string;
  warnings: string[];
  assetsDir?: string;
}

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

// ── HTML Sanitization ─────────────────────────────────────

const DANGEROUS_TAGS = ["script", "iframe", "object", "embed", "form", "input"];

/**
 * Sanitize HTML by removing dangerous tags, event handler attributes,
 * and javascript: URLs. Uses DOMParser (does not execute scripts).
 */
export function sanitizeHtml(html: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");

  for (const tag of DANGEROUS_TAGS) {
    const elements = doc.querySelectorAll(tag);
    elements.forEach((el) => el.remove());
  }

  const allElements = doc.querySelectorAll("*");
  allElements.forEach((el) => {
    const attrs = Array.from(el.attributes);
    for (const attr of attrs) {
      if (attr.name.startsWith("on")) {
        el.removeAttribute(attr.name);
      }
      if (
        (attr.name === "href" || attr.name === "src") &&
        attr.value.trim().toLowerCase().startsWith("javascript:")
      ) {
        el.removeAttribute(attr.name);
      }
    }
  });

  return doc.body.innerHTML;
}

// ── Dedicated Turndown instance for import ────────────────

const importTurndown = new TurndownService({
  headingStyle: "atx",
  hr: "---",
  bulletListMarker: "-",
  codeBlockStyle: "fenced",
  fence: "```",
  emDelimiter: "*",
  strongDelimiter: "**",
  linkStyle: "inlined",
});

importTurndown.addRule("strikethrough", {
  filter: ["s", "del"],
  replacement: (content) => `~~${content}~~`,
});

importTurndown.addRule("highlight", {
  filter: "mark",
  replacement: (content) => `==${content}==`,
});

importTurndown.addRule("underline", {
  filter: "u",
  replacement: (content) => `<u>${content}</u>`,
});

/**
 * Convert HTML to Markdown using the import-dedicated Turndown instance.
 * This instance does NOT have TipTap-specific rules (callout, math, footnote).
 */
function importHtmlToMarkdown(html: string): string {
  if (!html || html === "<p></p>") return "";
  return importTurndown.turndown(html);
}

// ── Format parsers ────────────────────────────────────────

function parseTxt(content: string): ParseResult {
  const paragraphs = content
    .split(/\r?\n\r?\n/)
    .filter((p) => p.trim())
    .map((p) => `<p>${p.replace(/\r?\n/g, "<br>")}</p>`)
    .join("\n");

  return { html: paragraphs, images: [], warnings: [] };
}

function parseHtml(content: string): ParseResult {
  const bodyMatch = content.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const html = bodyMatch ? bodyMatch[1]! : content;
  return { html, images: [], warnings: [] };
}

async function parseDocx(data: Uint8Array): Promise<ParseResult> {
  const images: ExtractedImage[] = [];
  let imageCounter = 0;
  const warnings: string[] = [];

  const result = await mammoth.convertToHtml(
    { arrayBuffer: data.buffer as ArrayBuffer },
    {
      convertImage: mammoth.images.imgElement((image) => {
        imageCounter++;
        const ext = image.contentType.split("/")[1] || "png";
        const filename = `img${String(imageCounter).padStart(3, "0")}.${ext}`;

        return image.read("base64").then((base64Data) => {
          const binaryString = atob(base64Data);
          const bytes = new Uint8Array(binaryString.length);
          for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }
          images.push({ filename, data: bytes });
          return { src: `__IMPORT_IMG__${filename}` };
        });
      }),
    }
  );

  if (result.messages && result.messages.length > 0) {
    for (const msg of result.messages) {
      if (msg.type === "warning") {
        warnings.push(msg.message);
      }
    }
  }

  return { html: result.value, images, warnings };
}

async function parseRtf(content: string): Promise<ParseResult> {
  const warnings: string[] = [];

  try {
    const doc = parseRTF(content);
    const html = toHTML(doc);
    return { html, images: [], warnings };
  } catch (err) {
    warnings.push(`RTF parsing error: ${err instanceof Error ? err.message : String(err)}`);
    return parseTxt(content);
  }
}

// ── Path utilities ────────────────────────────────────────

function getExtension(filePath: string): string {
  const parts = filePath.split(".");
  return parts.length > 1 ? parts.pop()!.toLowerCase() : "";
}

function getBaseName(filePath: string): string {
  const separator = filePath.includes("\\") ? "\\" : "/";
  const fileName = filePath.split(separator).pop() || filePath;
  const dotIndex = fileName.lastIndexOf(".");
  return dotIndex > 0 ? fileName.substring(0, dotIndex) : fileName;
}

function getDirectory(filePath: string): string {
  const separator = filePath.includes("\\") ? "\\" : "/";
  const parts = filePath.split(separator);
  parts.pop();
  return parts.join(separator);
}

// ── Image handling ────────────────────────────────────────

async function saveImages(
  images: ExtractedImage[],
  sourceFilePath: string,
): Promise<{ assetsDir: string; pathMap: Map<string, string> }> {
  const baseName = getBaseName(sourceFilePath);
  const dir = getDirectory(sourceFilePath);
  const separator = sourceFilePath.includes("\\") ? "\\" : "/";
  const assetsDir = `${dir}${separator}${baseName}_assets`;
  const pathMap = new Map<string, string>();

  const exists = await fileExists(assetsDir);
  if (!exists) {
    await createDirectory(assetsDir);
  }

  for (const image of images) {
    const imagePath = `${assetsDir}${separator}${image.filename}`;
    await writeBinaryFile(imagePath, image.data);
    pathMap.set(
      `__IMPORT_IMG__${image.filename}`,
      `${baseName}_assets/${image.filename}`,
    );
  }

  return { assetsDir, pathMap };
}

function replaceImagePlaceholders(
  html: string,
  pathMap: Map<string, string>,
): string {
  let result = html;
  for (const [placeholder, relativePath] of pathMap) {
    result = result.replaceAll(placeholder, relativePath);
  }
  return result;
}

// ── Main import function ──────────────────────────────────

export async function importFile(filePath: string): Promise<ImportResult> {
  const ext = getExtension(filePath);
  const title = getBaseName(filePath);

  const fileInfo = await stat(filePath);
  if (fileInfo.size > MAX_FILE_SIZE) {
    throw new Error("FILE_TOO_LARGE");
  }

  let parseResult: ParseResult;

  switch (ext) {
    case "txt": {
      const content = await readFile(filePath);
      parseResult = parseTxt(content);
      break;
    }
    case "html":
    case "htm": {
      const content = await readFile(filePath);
      parseResult = parseHtml(content);
      break;
    }
    case "docx": {
      const data = await readBinaryFile(filePath);
      parseResult = await parseDocx(data);
      break;
    }
    case "rtf": {
      const content = await readFile(filePath);
      parseResult = await parseRtf(content);
      break;
    }
    case "odt": {
      const data = await readBinaryFile(filePath);
      parseResult = await parseOdt(data);
      break;
    }
    default:
      throw new Error("UNSUPPORTED_FORMAT");
  }

  const sanitizedHtml = sanitizeHtml(parseResult.html);

  let assetsDir: string | undefined;
  let finalHtml = sanitizedHtml;

  if (parseResult.images.length > 0) {
    const { assetsDir: dir, pathMap } = await saveImages(
      parseResult.images,
      filePath,
    );
    assetsDir = dir;
    finalHtml = replaceImagePlaceholders(sanitizedHtml, pathMap);
  }

  const markdown = importHtmlToMarkdown(finalHtml);

  return {
    markdown,
    title,
    warnings: parseResult.warnings,
    assetsDir,
  };
}
