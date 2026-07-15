import { useAppStore } from "@/stores/app-store";

export interface ImageApplyAttrs {
  src: string;
  relativeSrc: string | null;
  placeholder?: boolean;
  phWidth?: number | null;
  phHeight?: number | null;
}

export type ImageApplyHandler = (attrs: ImageApplyAttrs) => void;

/** Set by callers (e.g. the placeholder NodeView's "Replace…" menu items) that
 *  want the dialog's result routed to an existing node instead of a fresh
 *  insertion. Cleared whenever the dialog closes. */
let overrideHandler: ImageApplyHandler | null = null;

export function getImageInsertOverrideHandler(): ImageApplyHandler | null {
  return overrideHandler;
}

export function clearImageInsertOverrideHandler(): void {
  overrideHandler = null;
}

export function openImageInsertDialog(mode: "url" | "placeholder", onApply?: ImageApplyHandler): void {
  overrideHandler = onApply ?? null;
  useAppStore.getState().setImageInsertDialogMode(mode);
}

const IMAGE_FILE_EXTENSIONS = ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "avif", "ico"];

/** Opens a native file picker and copies the chosen image into assets/.
 *  Returns null if the user cancelled. */
export async function pickImageFromFilePicker(): Promise<ImageApplyAttrs | null> {
  const { open } = await import("@tauri-apps/plugin-dialog");
  const selected = await open({
    multiple: false,
    filters: [{ name: "Images", extensions: IMAGE_FILE_EXTENSIONS }],
  });
  if (typeof selected !== "string") return null;

  const { saveImagePathToAssets } = await import("@/lib/image-assets");
  return saveImagePathToAssets(selected);
}
