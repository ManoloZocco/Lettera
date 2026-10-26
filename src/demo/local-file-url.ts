/**
 * `@/lib/local-file-url` in the demo build: the browser cannot load the
 * app's `localfile://` URLs, so the files of the demo that are not text (the
 * project's images, the Compile PDF) are served next to it, and their paths
 * map to those URLs.
 */
import { toLocalFileUrl as appUrl } from "@/lib/local-file-url";

export { fromLocalFileUrl, toFileUrl } from "@/lib/local-file-url";

let assets: Record<string, string> = {};

/** Absolute paths of the demo's files, and the URL each is served at. */
export function setDemoAssets(urls: Record<string, string>): void {
  assets = urls;
}

export function toLocalFileUrl(absolutePath: string): string {
  return assets[absolutePath] ?? appUrl(absolutePath);
}
