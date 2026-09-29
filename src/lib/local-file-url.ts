/**
 * Converts an absolute file path to a localfile:// protocol URL
 * that the Tauri webview can load via the registered custom protocol.
 *
 * Cross-platform:
 *   macOS/Linux: localfile://localhost/Users/...
 *   Windows:     http://localfile.localhost/C:/Users/...
 */
export function toLocalFileUrl(absolutePath: string): string {
  const encoded = encodeURIComponent(absolutePath).replace(/%2F/g, "/");

  // Windows paths contain backslashes and drive letters (e.g. C:\Users\...)
  if (absolutePath.match(/^[A-Za-z]:\\/)) {
    return `http://localfile.localhost/${encoded}`;
  }

  // macOS / Linux
  return `localfile://localhost${absolutePath.startsWith("/") ? "" : "/"}${encoded}`;
}

/** Inverse of {@link toLocalFileUrl}. Returns null for any other kind of URL. */
export function fromLocalFileUrl(url: string): string | null {
  const unix = "localfile://localhost";
  const windows = "http://localfile.localhost/";
  try {
    if (url.startsWith(windows)) return decodeURIComponent(url.slice(windows.length));
    if (url.startsWith(`${unix}/`)) return decodeURIComponent(url.slice(unix.length));
  } catch {
    return null;
  }
  return null;
}

/**
 * Checks if a URL is a localfile:// protocol URL.
 */
export function isLocalFileUrl(url: string): boolean {
  return (
    url.startsWith("localfile://localhost/") ||
    url.startsWith("http://localfile.localhost/")
  );
}
