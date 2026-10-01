import { useState, useEffect } from "react";
import { getFileSize } from "@/lib/tauri";
import { useTranslation } from "react-i18next";
import { getExtension, getFileName } from "@/lib/path-utils";

const TRANSPARENCY_FORMATS = new Set(["png", "webp", "avif", "gif", "svg"]);

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function normalizeFormat(ext: string): string {
  if (ext === "jpeg") return "JPG";
  return ext.toUpperCase();
}

interface ImageViewerProps {
  content: string; // "__IMAGE__:<dataUri>" or "__IMAGE_ERROR__"
  filePath: string;
}

export function ImageViewer({ content, filePath }: ImageViewerProps) {
  const { t } = useTranslation();
  const [dimensions, setDimensions] = useState<{ w: number; h: number } | null>(null);
  const [fileSize, setFileSize] = useState<string | null>(null);

  const isError = content === "__IMAGE_ERROR__";
  const dataUri = isError ? "" : content.replace("__IMAGE__:", "");
  const ext = getExtension(filePath);
  const showCheckerboard = TRANSPARENCY_FORMATS.has(ext);
  const format = normalizeFormat(ext);

  // Load dimensions from the image
  useEffect(() => {
    if (isError || !dataUri) return;
    const img = new Image();
    img.onload = () => setDimensions({ w: img.naturalWidth, h: img.naturalHeight });
    img.src = dataUri;
  }, [dataUri, isError]);

  // Load file size from backend
  useEffect(() => {
    if (!filePath) return;
    getFileSize(filePath)
      .then((bytes) => setFileSize(formatFileSize(bytes)))
      .catch(() => setFileSize(null));
  }, [filePath]);

  if (isError) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground">
        <p role="alert" className="text-sm">
          {t("imageViewer.cannotDisplay")}
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 p-8 overflow-auto">
      {/* Image with optional checkerboard */}
      <div
        className="relative rounded-lg overflow-hidden border border-border/30"
        style={showCheckerboard ? {
          backgroundImage: "linear-gradient(45deg, var(--muted) 25%, transparent 25%), linear-gradient(-45deg, var(--muted) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, var(--muted) 75%), linear-gradient(-45deg, transparent 75%, var(--muted) 75%)",
          backgroundSize: "16px 16px",
          backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0px",
        } : undefined}
      >
        <img
          src={dataUri}
          alt={getFileName(filePath)}
          className="max-w-full max-h-[calc(100vh-200px)] object-contain"
        />
      </div>

      {/* Metadata row */}
      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        {dimensions && (
          <span>{dimensions.w} × {dimensions.h}</span>
        )}
        <span>{format}</span>
        {fileSize && <span>{fileSize}</span>}
      </div>
    </div>
  );
}
