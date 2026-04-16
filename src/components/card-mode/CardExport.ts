import { toPng, toJpeg, toBlob } from "html-to-image";
import type {
  ExportOptions,
  AspectRatio,
  WatermarkOptions,
  WatermarkPosition,
} from "./types";
import { ASPECT_RATIO_SIZES } from "./types";

/**
 * Compute inline positioning styles for a watermark based on its position.
 * Positions are anchored relative to the card-slide frame.
 */
function watermarkPositionStyles(position: WatermarkPosition): Partial<CSSStyleDeclaration> {
  switch (position) {
    case "top-left":
      return { top: "12px", left: "12px" };
    case "top-right":
      return { top: "12px", right: "12px" };
    case "bottom-left":
      return { bottom: "12px", left: "12px" };
    case "center":
      return {
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
      };
    case "bottom-right":
    default:
      return { bottom: "12px", right: "12px" };
  }
}

/**
 * Inject a watermark element into a card clone before capture.
 * Returns the inserted element so the caller can remove it afterwards.
 */
function injectWatermark(clone: HTMLElement, watermark: WatermarkOptions): HTMLElement {
  const el = document.createElement("div");
  el.className = "card-watermark";
  el.textContent = watermark.text;

  const posStyles = watermarkPositionStyles(watermark.position);
  Object.assign(el.style, {
    position: "absolute",
    opacity: String(watermark.opacity),
    pointerEvents: "none",
    zIndex: "999",
    ...posStyles,
  });

  clone.appendChild(el);
  return el;
}

export async function exportCardAsImage(
  element: HTMLElement,
  aspectRatio: AspectRatio,
  options: ExportOptions
): Promise<Blob> {
  const size = ASPECT_RATIO_SIZES[aspectRatio];
  const multiplier = options.resolution === "2x" ? 2 : 1;

  // PDF is a separate path; in case it's requested here, fall back to PNG encoding.
  const imageFormat: "png" | "jpeg" = options.format === "jpeg" ? "jpeg" : "png";

  // Get original rendered dimensions to keep physical proportions exact
  const rect = element.getBoundingClientRect();
  const baseRatio = size.width / rect.width;
  const finalPixelRatio = baseRatio * multiplier;

  const offscreen = document.createElement("div");
  offscreen.style.position = "fixed";
  offscreen.style.left = "-99999px";
  offscreen.style.top = "0";
  offscreen.style.width = `${rect.width}px`;
  offscreen.style.height = `${rect.height}px`;
  offscreen.style.overflow = "hidden";
  offscreen.style.zIndex = "-1";
  document.body.appendChild(offscreen);

  const clone = element.cloneNode(true) as HTMLElement;
  clone.style.width = `${rect.width}px`;
  clone.style.height = `${rect.height}px`;
  clone.style.maxWidth = "none";
  clone.style.margin = "0";
  clone.style.borderRadius = "0";
  clone.style.boxShadow = "none";
  clone.classList.add("card-slide-export");
  offscreen.appendChild(clone);

  // Watermark: inject into the cloned frame before capture so it's part of the image.
  if (options.watermark?.enabled && options.watermark.text.trim().length > 0) {
    injectWatermark(clone, options.watermark);
  }

  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

  try {
    const captureOptions = {
      width: rect.width,
      height: rect.height,
      canvasWidth: size.width * multiplier,
      canvasHeight: size.height * multiplier,
      pixelRatio: finalPixelRatio,
      cacheBust: true,
      style: {
        transform: "none",
        margin: "0",
      },
    };

    let dataUrl: string;
    if (imageFormat === "jpeg") {
      dataUrl = await toJpeg(clone, { ...captureOptions, quality: options.jpegQuality });
    } else {
      dataUrl = await toPng(clone, captureOptions);
    }

    const byteString = atob(dataUrl.split(",")[1] ?? "");
    const mimeType = imageFormat === "jpeg" ? "image/jpeg" : "image/png";
    const ab = new ArrayBuffer(byteString.length);
    const ia = new Uint8Array(ab);
    for (let i = 0; i < byteString.length; i++) {
      ia[i] = byteString.charCodeAt(i);
    }
    return new Blob([ab], { type: mimeType });
  } finally {
    document.body.removeChild(offscreen);
  }
}

export async function exportAllCards(
  elements: HTMLElement[],
  aspectRatio: AspectRatio,
  options: ExportOptions
): Promise<{ name: string; blob: Blob }[]> {
  const ext = options.format === "jpeg" ? "jpg" : "png";
  const results: { name: string; blob: Blob }[] = [];
  const promises = elements.map(async (el, i) => {
    if (!el) return null;
    const blob = await exportCardAsImage(el, aspectRatio, options);
    return { name: `slide-${String(i + 1).padStart(2, "0")}.${ext}`, blob };
  });

  const resolved = await Promise.all(promises);
  for (const res of resolved) {
    if (res) results.push(res);
  }
  return results;
}

export async function exportAsZip(files: { name: string; blob: Blob }[]): Promise<Blob> {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  for (const file of files) {
    zip.file(file.name, file.blob);
  }
  return zip.generateAsync({ type: "blob" });
}

/**
 * Render one or more cards into a single PDF document.
 * Each card becomes a full-bleed page sized to the export aspect-ratio in pixels.
 */
export async function exportToPdf(
  elements: HTMLElement[],
  aspectRatio: AspectRatio,
  options: ExportOptions
): Promise<Blob> {
  if (elements.length === 0) {
    throw new Error("No cards to export");
  }

  // Dynamic import so jspdf is only loaded when PDF export is used.
  const jspdfModule = (await import("jspdf")) as typeof import("jspdf");
  const JsPDFCtor = jspdfModule.jsPDF ?? (jspdfModule as unknown as { default: typeof import("jspdf").jsPDF }).default;

  const size = ASPECT_RATIO_SIZES[aspectRatio];
  const pdfWidth = size.width;
  const pdfHeight = size.height;
  const orientation: "landscape" | "portrait" =
    pdfWidth >= pdfHeight ? "landscape" : "portrait";

  const pdf = new JsPDFCtor({
    unit: "px",
    format: [pdfWidth, pdfHeight],
    orientation,
  });

  // Render each card to PNG via the existing pipeline, then add as a full-bleed page.
  // We intentionally force PNG here regardless of options.format.
  const pngOptions: ExportOptions = { ...options, format: "png" };

  for (let i = 0; i < elements.length; i++) {
    const el = elements[i];
    if (!el) continue;
    const blob = await exportCardAsImage(el, aspectRatio, pngOptions);
    const dataUrl = await blobToDataUrl(blob);
    if (i > 0) {
      pdf.addPage([pdfWidth, pdfHeight], orientation);
    }
    pdf.addImage(dataUrl, "PNG", 0, 0, pdfWidth, pdfHeight);
  }

  return pdf.output("blob");
}

/**
 * Copy a single card's PNG rendering to the system clipboard.
 * Throws when ClipboardItem is not available so callers can surface a toast.
 */
export async function copyCardToClipboard(
  element: HTMLElement,
  aspectRatio: AspectRatio,
  options: ExportOptions
): Promise<void> {
  if (typeof window === "undefined" || typeof window.ClipboardItem === "undefined") {
    throw new Error("ClipboardItem not supported in this environment");
  }
  if (!navigator.clipboard || typeof navigator.clipboard.write !== "function") {
    throw new Error("Clipboard write not supported");
  }

  // Reuse the capture path but bypass the atob round-trip by using toBlob directly.
  const size = ASPECT_RATIO_SIZES[aspectRatio];
  const multiplier = options.resolution === "2x" ? 2 : 1;
  const rect = element.getBoundingClientRect();
  const baseRatio = size.width / rect.width;
  const finalPixelRatio = baseRatio * multiplier;

  const offscreen = document.createElement("div");
  offscreen.style.position = "fixed";
  offscreen.style.left = "-99999px";
  offscreen.style.top = "0";
  offscreen.style.width = `${rect.width}px`;
  offscreen.style.height = `${rect.height}px`;
  offscreen.style.overflow = "hidden";
  offscreen.style.zIndex = "-1";
  document.body.appendChild(offscreen);

  const clone = element.cloneNode(true) as HTMLElement;
  clone.style.width = `${rect.width}px`;
  clone.style.height = `${rect.height}px`;
  clone.style.maxWidth = "none";
  clone.style.margin = "0";
  clone.style.borderRadius = "0";
  clone.style.boxShadow = "none";
  clone.classList.add("card-slide-export");
  offscreen.appendChild(clone);

  if (options.watermark?.enabled && options.watermark.text.trim().length > 0) {
    injectWatermark(clone, options.watermark);
  }

  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

  try {
    const blob = await toBlob(clone, {
      width: rect.width,
      height: rect.height,
      canvasWidth: size.width * multiplier,
      canvasHeight: size.height * multiplier,
      pixelRatio: finalPixelRatio,
      cacheBust: true,
      style: { transform: "none", margin: "0" },
    });

    if (!blob) {
      throw new Error("Failed to encode card as PNG blob");
    }

    await navigator.clipboard.write([
      new window.ClipboardItem({ "image/png": blob }),
    ]);
  } finally {
    document.body.removeChild(offscreen);
  }
}

// --- Helpers ---------------------------------------------------------------

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("FileReader failed"));
    reader.readAsDataURL(blob);
  });
}
