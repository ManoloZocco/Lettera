import { toPng, toJpeg } from "html-to-image";
import type { ExportOptions, AspectRatio } from "./types";
import { ASPECT_RATIO_SIZES } from "./types";

export async function exportCardAsImage(
  element: HTMLElement,
  aspectRatio: AspectRatio,
  options: ExportOptions
): Promise<Blob> {
  const size = ASPECT_RATIO_SIZES[aspectRatio];
  const multiplier = options.resolution === "2x" ? 2 : 1;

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
    if (options.format === "jpeg") {
      dataUrl = await toJpeg(clone, { ...captureOptions, quality: options.jpegQuality });
    } else {
      dataUrl = await toPng(clone, captureOptions);
    }

    const byteString = atob(dataUrl.split(",")[1] ?? "");
    const mimeType = options.format === "jpeg" ? "image/jpeg" : "image/png";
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
