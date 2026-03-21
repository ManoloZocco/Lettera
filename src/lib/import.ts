import TurndownService from "turndown";
import mammoth from "mammoth";
import { parseRTF, toHTML } from "@jonahschulte/rtf-toolkit";
import { readFile as readBinaryFile, stat } from "@tauri-apps/plugin-fs";
import { readFile, writeBinaryFile, createDirectory } from "@/lib/tauri";
import { parseOdt } from "@/lib/import-odt";
import { getFileName, getFolderPath, stripExtension, joinPath } from "@/lib/path-utils";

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
export const IMG_PLACEHOLDER_PREFIX = "__IMPORT_IMG__";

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
          const bytes = Uint8Array.from(atob(base64Data), (c) => c.charCodeAt(0));
          images.push({ filename, data: bytes });
          return { src: `${IMG_PLACEHOLDER_PREFIX}${filename}` };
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

// ── Image handling ────────────────────────────────────────

async function saveImages(
  images: ExtractedImage[],
  sourceFilePath: string,
): Promise<{ assetsDir: string; pathMap: Map<string, string> }> {
  const baseName = stripExtension(getFileName(sourceFilePath));
  const dir = getFolderPath(sourceFilePath);
  const assetsDir = joinPath(dir, `${baseName}_assets`);
  const pathMap = new Map<string, string>();

  // Create assets directory (ignore "already exists" errors)
  try {
    await createDirectory(assetsDir);
  } catch {
    // Directory already exists — safe to continue
  }

  // Save all images in parallel
  await Promise.all(
    images.map(async (image) => {
      const imagePath = joinPath(assetsDir, image.filename);
      await writeBinaryFile(imagePath, image.data);
      pathMap.set(
        `${IMG_PLACEHOLDER_PREFIX}${image.filename}`,
        `${baseName}_assets/${image.filename}`,
      );
    }),
  );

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
  const fileName = getFileName(filePath);
  const ext = fileName.includes(".") ? fileName.split(".").pop()!.toLowerCase() : "";
  const title = stripExtension(fileName);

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

// ── Supported import extensions ───────────────────────────

export const IMPORT_EXTENSIONS = ["docx", "rtf", "odt", "html", "htm", "txt"];

// ── Shared import UI flow ─────────────────────────────────

/**
 * Full import workflow: open file dialog → parse → create new tab → show toast.
 * Used by both TitlebarActions and StartScreen to avoid duplication.
 */
export async function handleImportFlow(
  t: (key: string, opts?: Record<string, string>) => string,
): Promise<void> {
  const { open } = await import("@tauri-apps/plugin-dialog");
  const { markdownToHtml } = await import("@/lib/markdown");
  const { useAppStore } = await import("@/stores/app-store");
  const { toast } = await import("sonner");

  const selected = await open({
    multiple: false,
    filters: [
      { name: t("dialog.importFormats"), extensions: IMPORT_EXTENSIONS },
      { name: t("dialog.allFiles"), extensions: ["*"] },
    ],
    title: t("import.dialogTitle"),
  });

  if (!selected) return;

  useAppStore.getState().setImportState("importing");

  try {
    const result = await importFile(selected as string);
    const html = markdownToHtml(result.markdown);

    useAppStore.getState().newFile();
    useAppStore.getState().setFileContent(html);
    useAppStore.getState().setDocumentTitle(result.title);

    if (result.warnings.length > 0) {
      toast.warning(
        t("import.warnings", { list: result.warnings.join(", ") }),
        { duration: 8000 },
      );
    } else {
      toast.success(t("import.success"), { duration: 3000 });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg === "FILE_TOO_LARGE") {
      toast.error(t("import.fileTooLarge"));
    } else if (msg === "UNSUPPORTED_FORMAT") {
      toast.error(t("import.unsupportedFormat"));
    } else {
      toast.error(t("import.error"));
      console.error("Import failed:", err);
    }
  } finally {
    useAppStore.getState().setImportState("idle");
  }
}
