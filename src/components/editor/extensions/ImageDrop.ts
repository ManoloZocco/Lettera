import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import type { Editor } from "@tiptap/core";
import type { EditorView } from "@tiptap/pm/view";
import { useAppStore } from "@/stores/app-store";
import { NEW_FILE, getFolderPath, joinPath } from "@/lib/path-utils";
import { createDirectory, writeBinaryFile } from "@/lib/tauri";
import { toLocalFileUrl } from "@/lib/local-file-url";

const IMAGE_EXTENSIONS = new Set([
  "png", "jpg", "jpeg", "gif", "svg", "webp", "bmp", "ico",
]);

function isImageFile(path: string): boolean {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  return IMAGE_EXTENSIONS.has(ext);
}

interface ImageInsert {
  /** localfile:// URL for rendering in the webview */
  src: string;
  /** Relative path for markdown serialization (null if unsaved doc) */
  relativeSrc: string | null;
}

/**
 * Saves image bytes to an assets/ folder next to the current document,
 * then returns a localfile:// URL for display and the relative path for markdown.
 * Falls back to base64 if the document hasn't been saved yet.
 */
async function saveImageToAssets(file: File): Promise<ImageInsert> {
  try {
    const { currentFile } = useAppStore.getState();

    // If no saved file yet, fall back to base64 only
    if (!currentFile || currentFile === NEW_FILE) {
      return { src: await fileToBase64(file), relativeSrc: null };
    }

    const docDir = getFolderPath(currentFile);
    const assetsDir = joinPath(docDir, "assets");

    // Ensure assets directory exists
    await createDirectory(assetsDir);

    // Generate unique filename
    const timestamp = Date.now();
    const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
    const fileName = `${timestamp}-${safeName}`;
    const filePath = joinPath(assetsDir, fileName);
    const relativePath = `assets/${fileName}`;

    // Convert file to Uint8Array and save to disk
    const buffer = new Uint8Array(await file.arrayBuffer());
    await writeBinaryFile(filePath, buffer);

    // Use localfile:// protocol for zero-copy rendering from disk
    const localUrl = toLocalFileUrl(filePath);

    return { src: localUrl, relativeSrc: relativePath };
  } catch (err) {
    console.error("Failed to save image to assets, falling back to base64:", err);
    return { src: await fileToBase64(file), relativeSrc: null };
  }
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.readAsDataURL(file);
  });
}

export const ImageDrop = Extension.create({
  name: "imageDrop",

  addProseMirrorPlugins() {
    const editor = this.editor;

    return [
      new Plugin({
        key: new PluginKey("imageDrop"),
        props: {
          handleDrop(view, event) {
            if (!event.dataTransfer) return false;

            console.log("[ImageDrop] handleDrop called", {
              files: event.dataTransfer.files.length,
              types: Array.from(event.dataTransfer.types),
              textPlain: event.dataTransfer.getData("text/plain"),
            });

            // Handle files dropped from OS
            const files = Array.from(event.dataTransfer.files);
            const imageFiles = files.filter((f) =>
              f.type.startsWith("image/")
            );

            if (imageFiles.length === 0) {
              // Check for file paths (Tauri drag-and-drop provides paths)
              const text = event.dataTransfer.getData("text/plain");
              if (text && isImageFile(text)) {
                event.preventDefault();
                insertImageFromPath(editor, text, view, event);
                return true;
              }
              return false;
            }

            event.preventDefault();

            for (const file of imageFiles) {
              const coordinates = view.posAtCoords({
                left: event.clientX,
                top: event.clientY,
              });

              saveImageToAssets(file).then(({ src, relativeSrc }) => {
                if (coordinates) {
                  editor
                    .chain()
                    .focus()
                    .insertContentAt(coordinates.pos, {
                      type: "image",
                      attrs: { src, relativeSrc },
                    })
                    .run();
                }
              });
            }

            return true;
          },

          handlePaste(_view, event) {
            const items = event.clipboardData?.items;
            if (!items) return false;

            for (const item of Array.from(items)) {
              if (item.type.startsWith("image/")) {
                event.preventDefault();
                const file = item.getAsFile();
                if (!file) continue;

                saveImageToAssets(file).then(({ src, relativeSrc }) => {
                  editor
                    .chain()
                    .focus()
                    .setImage({ src, relativeSrc } as any)
                    .run();
                });
                return true;
              }
            }

            return false;
          },
        },
      }),
    ];
  },
});

async function insertImageFromPath(
  editor: Editor,
  path: string,
  view: EditorView,
  event: DragEvent
) {
  try {
    // Use localfile:// protocol directly — no need to read bytes
    const localUrl = toLocalFileUrl(path);
    const coordinates = view.posAtCoords({
      left: event.clientX,
      top: event.clientY,
    });

    if (coordinates) {
      editor
        .chain()
        .focus()
        .insertContentAt(coordinates.pos, {
          type: "image",
          attrs: { src: localUrl },
        })
        .run();
    }
  } catch (err) {
    console.error("Failed to load image from path:", err);
  }
}
