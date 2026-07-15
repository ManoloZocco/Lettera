import { useAppStore } from "@/stores/app-store";
import { NEW_FILE, getFolderPath, joinPath } from "@/lib/path-utils";
import { createDirectory, writeBinaryFile, downloadImage, copyImageFile } from "@/lib/tauri";
import { toLocalFileUrl } from "@/lib/local-file-url";

export interface ImageInsert {
  /** localfile:// URL (or data: URL fallback) for rendering in the webview */
  src: string;
  /** Relative path for markdown serialization (null if unsaved doc) */
  relativeSrc: string | null;
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9.-]/g, "_");
}

function basenameOf(path: string): string {
  return path.split(/[/\\]/).pop() ?? "image";
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.readAsDataURL(file);
  });
}

/** Resolves the assets/ directory for the currently open document, or null if unsaved. */
export function getAssetsDirForCurrentDoc(): { docDir: string; assetsDir: string } | null {
  const { currentFile } = useAppStore.getState();
  if (!currentFile || currentFile === NEW_FILE) return null;
  const docDir = getFolderPath(currentFile);
  return { docDir, assetsDir: joinPath(docDir, "assets") };
}

/**
 * Saves image bytes to an assets/ folder next to the current document,
 * then returns a localfile:// URL for display and the relative path for markdown.
 * Falls back to base64 if the document hasn't been saved yet.
 */
export async function saveImageToAssets(file: File): Promise<ImageInsert> {
  try {
    const location = getAssetsDirForCurrentDoc();
    if (!location) {
      return { src: await fileToBase64(file), relativeSrc: null };
    }
    const { assetsDir } = location;

    await createDirectory(assetsDir);

    const timestamp = Date.now();
    const safeName = sanitizeFileName(file.name);
    const fileName = `${timestamp}-${safeName}`;
    const filePath = joinPath(assetsDir, fileName);
    const relativePath = `assets/${fileName}`;

    const buffer = new Uint8Array(await file.arrayBuffer());
    await writeBinaryFile(filePath, buffer);

    return { src: toLocalFileUrl(filePath), relativeSrc: relativePath };
  } catch (err) {
    console.error("Failed to save image to assets, falling back to base64:", err);
    return { src: await fileToBase64(file), relativeSrc: null };
  }
}

/**
 * Copies an image from an absolute local path (e.g. chosen via a native file
 * picker) into assets/. Falls back to referencing the path directly via
 * localfile:// if the document hasn't been saved yet.
 */
export async function saveImagePathToAssets(path: string): Promise<ImageInsert> {
  const location = getAssetsDirForCurrentDoc();
  if (!location) {
    return { src: toLocalFileUrl(path), relativeSrc: null };
  }
  const { assetsDir } = location;

  const timestamp = Date.now();
  const safeName = sanitizeFileName(basenameOf(path));
  const fileName = `${timestamp}-${safeName}`;
  const filePath = joinPath(assetsDir, fileName);
  const relativePath = `assets/${fileName}`;

  await copyImageFile(path, assetsDir, fileName);

  return { src: toLocalFileUrl(filePath), relativeSrc: relativePath };
}

/**
 * Downloads a remote image into assets/ via the Rust backend (the webview
 * CSP blocks cross-origin fetch(), so this always goes through Tauri).
 * Requires a saved document — callers must check `getAssetsDirForCurrentDoc()`
 * first and offer the "link remote" alternative otherwise.
 */
export async function downloadImageToAssets(url: string): Promise<ImageInsert> {
  const location = getAssetsDirForCurrentDoc();
  if (!location) {
    throw new Error("Cannot download images into an unsaved document");
  }
  const { assetsDir } = location;

  await createDirectory(assetsDir);
  const { fileName } = await downloadImage(url, assetsDir);
  const filePath = joinPath(assetsDir, fileName);

  return { src: toLocalFileUrl(filePath), relativeSrc: `assets/${fileName}` };
}
