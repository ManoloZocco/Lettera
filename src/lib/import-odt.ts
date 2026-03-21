import JSZip from "jszip";
import type { ExtractedImage, ParseResult } from "@/lib/import";
import { IMG_PLACEHOLDER_PREFIX } from "@/lib/import";

// ── Style resolution ──────────────────────────────────────

interface StyleInfo {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
}

/**
 * Parse ODF styles from XML. Uses tagName matching (e.g. "style:style")
 * rather than querySelector with unqualified names, for reliable
 * namespace handling across WebView engines.
 */
function parseStyles(root: Element): Map<string, StyleInfo> {
  const styles = new Map<string, StyleInfo>();

  const styleNodes = findByTagName(root, "style:style");
  for (const node of styleNodes) {
    const name = node.getAttribute("style:name");
    if (!name) continue;

    const textProps = findByTagName(node, "style:text-properties")[0];
    if (!textProps) continue;

    const info: StyleInfo = {};
    if (textProps.getAttribute("fo:font-weight") === "bold") info.bold = true;
    if (textProps.getAttribute("fo:font-style") === "italic") info.italic = true;
    const underline = textProps.getAttribute("style:text-underline-style");
    if (underline && underline !== "none") info.underline = true;

    styles.set(name, info);
  }

  return styles;
}

/** Find all descendant elements matching a namespaced tagName (e.g. "style:style"). */
function findByTagName(root: Element, tag: string): Element[] {
  const results: Element[] = [];
  const walk = (el: Element) => {
    if (el.tagName === tag) results.push(el);
    for (const child of el.children) walk(child);
  };
  walk(root);
  return results;
}

// ── Supported ODF tags (whitelist) ────────────────────────

const SUPPORTED_TAGS = new Set([
  "text:p", "text:h", "text:list", "text:list-item",
  "text:span", "text:a", "text:line-break", "text:tab",
  "text:s", "text:soft-page-break",
  "draw:frame", "draw:image",
  "table:table", "table:table-row", "table:table-cell",
  "table:table-header-rows",
]);

const UNSUPPORTED_WARNING_TAGS = new Set([
  "text:note", "text:tracked-changes", "text:change",
  "text:change-start", "text:change-end",
]);

// ── XML → HTML conversion ─────────────────────────────────

function convertNode(
  node: Element,
  styles: Map<string, StyleInfo>,
  warnings: Set<string>,
): string {
  const tag = node.tagName;

  if (tag === "text:p") {
    const children = convertChildren(node, styles, warnings);
    return `<p>${children || "&nbsp;"}</p>\n`;
  }

  if (tag === "text:h") {
    const level = Math.min(6, Math.max(1, parseInt(node.getAttribute("text:outline-level") || "1", 10)));
    const children = convertChildren(node, styles, warnings);
    return `<h${level}>${children}</h${level}>\n`;
  }

  if (tag === "text:list") {
    const children = convertChildren(node, styles, warnings);
    return `<ul>\n${children}</ul>\n`;
  }

  if (tag === "text:list-item") {
    const children = convertChildren(node, styles, warnings);
    const cleaned = children.replace(/<\/?p>/g, "").trim();
    return `<li>${cleaned}</li>\n`;
  }

  if (tag === "text:span") {
    const styleName = node.getAttribute("text:style-name");
    const styleInfo = styleName ? styles.get(styleName) : undefined;
    let children = convertChildren(node, styles, warnings);

    if (styleInfo?.bold) children = `<strong>${children}</strong>`;
    if (styleInfo?.italic) children = `<em>${children}</em>`;
    if (styleInfo?.underline) children = `<u>${children}</u>`;

    return children;
  }

  if (tag === "text:a") {
    const href = node.getAttribute("xlink:href") || "";
    const children = convertChildren(node, styles, warnings);
    return `<a href="${href}">${children}</a>`;
  }

  if (tag === "text:line-break") return "<br>";
  if (tag === "text:tab") return "\t";

  if (tag === "text:s") {
    const count = parseInt(node.getAttribute("text:c") || "1", 10);
    return " ".repeat(count);
  }

  if (tag === "draw:frame") {
    const image = findByTagName(node, "draw:image")[0];
    if (image) return convertNode(image, styles, warnings);
    warnings.add("Shapes/text boxes ignored");
    return "";
  }

  if (tag === "draw:image") {
    const href = node.getAttribute("xlink:href") || "";
    if (href.startsWith("Pictures/")) {
      return `<img src="${IMG_PLACEHOLDER_PREFIX}${href.replace("Pictures/", "")}">`;
    }
    return "";
  }

  if (tag === "table:table") {
    return `<table>\n${convertChildren(node, styles, warnings)}</table>\n`;
  }

  if (tag === "table:table-header-rows") {
    return convertChildren(node, styles, warnings);
  }

  if (tag === "table:table-row") {
    return `<tr>${convertChildren(node, styles, warnings)}</tr>\n`;
  }

  if (tag === "table:table-cell") {
    const children = convertChildren(node, styles, warnings);
    const cleaned = children.replace(/<\/?p>/g, "").trim();
    return `<td>${cleaned}</td>`;
  }

  if (tag === "text:soft-page-break") return "";

  if (UNSUPPORTED_WARNING_TAGS.has(tag)) {
    warnings.add(`${tag.replace("text:", "").replace("draw:", "")} ignored`);
    return "";
  }

  if (
    (tag.startsWith("text:") || tag.startsWith("draw:") || tag.startsWith("table:")) &&
    !SUPPORTED_TAGS.has(tag)
  ) {
    warnings.add(`Unsupported element: ${tag}`);
  }

  return convertChildren(node, styles, warnings);
}

function convertChildren(
  node: Element,
  styles: Map<string, StyleInfo>,
  warnings: Set<string>,
): string {
  let result = "";
  for (const child of node.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      result += child.textContent || "";
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      result += convertNode(child as Element, styles, warnings);
    }
  }
  return result;
}

// ── Public API ────────────────────────────────────────────

export async function parseOdt(data: Uint8Array): Promise<ParseResult> {
  const zip = await JSZip.loadAsync(data);
  const warnings = new Set<string>();
  const images: ExtractedImage[] = [];

  // Read styles.xml and content.xml in parallel
  const contentFile = zip.file("content.xml");
  if (!contentFile) {
    return { html: "", images: [], warnings: ["ODT file is missing content.xml"] };
  }

  const stylesFile = zip.file("styles.xml");
  const [contentXml, stylesXml] = await Promise.all([
    contentFile.async("string"),
    stylesFile ? stylesFile.async("string") : Promise.resolve(null),
  ]);

  // Parse styles
  let styles = new Map<string, StyleInfo>();
  if (stylesXml) {
    const stylesDoc = new DOMParser().parseFromString(stylesXml, "text/xml");
    styles = parseStyles(stylesDoc.documentElement);
  }

  // Parse content
  const doc = new DOMParser().parseFromString(contentXml, "text/xml");

  // Merge automatic styles from content.xml
  const autoStyles = findByTagName(doc.documentElement, "office:automatic-styles")[0];
  if (autoStyles) {
    const autoMap = parseStyles(autoStyles);
    for (const [key, value] of autoMap) {
      styles.set(key, value);
    }
  }

  // Find body/text element
  const body =
    findByTagName(doc.documentElement, "office:text")[0] ||
    findByTagName(doc.documentElement, "office:body")[0] ||
    doc.documentElement;

  const html = convertNode(body, styles, warnings);

  // Extract images from Pictures/ directory
  const picturesFolder = zip.folder("Pictures");
  if (picturesFolder) {
    const pictureFiles: { name: string; file: JSZip.JSZipObject }[] = [];
    picturesFolder.forEach((relativePath, file) => {
      if (!file.dir) {
        pictureFiles.push({ name: relativePath, file });
      }
    });

    const extracted = await Promise.all(
      pictureFiles.map(async ({ name, file }) => ({
        filename: name,
        data: await file.async("uint8array"),
      })),
    );
    images.push(...extracted);
  }

  return { html, images, warnings: Array.from(warnings) };
}
