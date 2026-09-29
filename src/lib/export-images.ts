/**
 * Loads the images of a document so the DOCX and ODT writers can embed them.
 *
 * Both formats accept PNG, JPEG, GIF and BMP everywhere. Anything else (SVG,
 * WebP, AVIF…) is rasterised to PNG through a canvas when the runtime has
 * one; when it does not, the image is reported as unavailable and the writer
 * falls back to a text placeholder instead of producing a file Word refuses.
 */
import { fromLocalFileUrl } from "@/lib/local-file-url";

export type EmbeddableImageType = "png" | "jpg" | "gif" | "bmp";

export interface ExportImage {
  data: Uint8Array;
  type: EmbeddableImageType;
  /** Intrinsic size in CSS pixels. */
  width: number;
  height: number;
}

export type ExportImageMap = Map<string, ExportImage | null>;

interface ImageNodeLike {
  type: string;
  attrs?: Record<string, unknown>;
  content?: ImageNodeLike[];
}

export const MIME_BY_TYPE: Record<EmbeddableImageType, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  gif: "image/gif",
  bmp: "image/bmp",
};

function collectSources(node: ImageNodeLike, out: Set<string>): void {
  if (node.type === "image") {
    const src = node.attrs?.src;
    if (typeof src === "string" && src) out.add(src);
  }
  for (const child of node.content ?? []) collectSources(child, out);
}

export async function loadExportImages(doc: ImageNodeLike): Promise<ExportImageMap> {
  const sources = new Set<string>();
  collectSources(doc, sources);
  const map: ExportImageMap = new Map();
  await Promise.all(
    [...sources].map(async (src) => {
      map.set(src, await loadImage(src).catch(() => null));
    }),
  );
  return map;
}

async function loadImage(src: string): Promise<ExportImage | null> {
  const bytes = await readSource(src);
  if (!bytes) return null;
  const probed = probeImage(bytes);
  if (probed) return { data: bytes, ...probed };
  return rasterise(bytes);
}

async function readSource(src: string): Promise<Uint8Array | null> {
  if (src.startsWith("data:")) return decodeDataUrl(src);

  const localPath = fromLocalFileUrl(src);
  if (localPath) {
    const { readImageBase64 } = await import("@/lib/tauri");
    return decodeDataUrl(await readImageBase64(localPath));
  }

  if (/^https?:\/\//i.test(src)) {
    // The webview CSP may refuse remote fetches; the caller then keeps the
    // placeholder, which is still better than failing the whole export.
    const response = await fetch(src);
    if (!response.ok) return null;
    return new Uint8Array(await response.arrayBuffer());
  }

  return null;
}

function decodeDataUrl(url: string): Uint8Array | null {
  const comma = url.indexOf(",");
  if (comma === -1) return null;
  const header = url.slice(0, comma);
  const payload = url.slice(comma + 1);
  if (header.endsWith(";base64")) {
    const binary = atob(payload);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
  return new TextEncoder().encode(decodeURIComponent(payload));
}

/** Reads type and pixel size straight from the file header. */
export function probeImage(
  b: Uint8Array,
): { type: EmbeddableImageType; width: number; height: number } | null {
  const u16be = (i: number) => (b[i]! << 8) | b[i + 1]!;
  const u16le = (i: number) => b[i]! | (b[i + 1]! << 8);
  const u32be = (i: number) => ((b[i]! << 24) >>> 0) + (b[i + 1]! << 16) + (b[i + 2]! << 8) + b[i + 3]!;
  const i32le = (i: number) => b[i]! | (b[i + 1]! << 8) | (b[i + 2]! << 16) | (b[i + 3]! << 24);

  // PNG: signature, then the IHDR chunk
  if (b.length >= 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    return { type: "png", width: u32be(16), height: u32be(20) };
  }
  // GIF87a / GIF89a
  if (b.length >= 10 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) {
    return { type: "gif", width: u16le(6), height: u16le(8) };
  }
  // BMP
  if (b.length >= 26 && b[0] === 0x42 && b[1] === 0x4d) {
    return { type: "bmp", width: Math.abs(i32le(18)), height: Math.abs(i32le(22)) };
  }
  // JPEG: walk the segments up to the first start-of-frame marker
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const marker = b[i + 1]!;
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        i += 2;
        continue;
      }
      const isFrame =
        marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isFrame) return { type: "jpg", width: u16be(i + 7), height: u16be(i + 5) };
      i += 2 + u16be(i + 2);
    }
    return null;
  }
  return null;
}

/** Converts any format the webview can display into a PNG. */
async function rasterise(bytes: Uint8Array): Promise<ExportImage | null> {
  if (typeof document === "undefined" || typeof URL.createObjectURL !== "function") return null;
  const isSvg = /^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(
    new TextDecoder().decode(bytes.subarray(0, 512)),
  );
  const blob = new Blob([bytes as BlobPart], isSvg ? { type: "image/svg+xml" } : {});
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      const el = new Image();
      const timer = setTimeout(() => resolve(null), 5000);
      el.onload = () => {
        clearTimeout(timer);
        resolve(el);
      };
      el.onerror = () => {
        clearTimeout(timer);
        resolve(null);
      };
      el.src = url;
    });
    if (!img || !img.naturalWidth || !img.naturalHeight) return null;
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!png) return null;
    return {
      data: new Uint8Array(await png.arrayBuffer()),
      type: "png",
      width: img.naturalWidth,
      height: img.naturalHeight,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
