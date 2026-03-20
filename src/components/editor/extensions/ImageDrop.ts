import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import type { Editor } from "@tiptap/core";
import type { EditorView } from "@tiptap/pm/view";

const IMAGE_EXTENSIONS = new Set([
  "png", "jpg", "jpeg", "gif", "svg", "webp", "bmp", "ico",
]);

function isImageFile(path: string): boolean {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  return IMAGE_EXTENSIONS.has(ext);
}

/**
 * Saves image bytes to an assets/ folder next to the current document.
 * Returns the relative path to use as the image src.
 * Falls back to base64 if the document hasn't been saved yet.
 */
async function saveImageToAssets(
  file: File,
  _editor: Editor
): Promise<string> {
  try {
    const { useAppStore } = await import("@/stores/app-store");
    const { currentFile } = useAppStore.getState();
    const { NEW_FILE, getFolderPath } = await import("@/lib/path-utils");
    const { createDirectory, writeBinaryFile } = await import("@/lib/tauri");

    // If no saved file yet, fall back to base64
    if (!currentFile || currentFile === NEW_FILE) {
      return fileToBase64(file);
    }

    const docDir = getFolderPath(currentFile);
    const sep = currentFile.includes("/") ? "/" : "\\";
    const assetsDir = docDir + sep + "assets";

    // Ensure assets directory exists
    await createDirectory(assetsDir);

    // Generate unique filename
    const timestamp = Date.now();
    const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
    const fileName = `${timestamp}-${safeName}`;
    const filePath = assetsDir + sep + fileName;

    // Convert file to Uint8Array and save
    const buffer = new Uint8Array(await file.arrayBuffer());
    await writeBinaryFile(filePath, buffer);

    // Return relative path for the markdown
    return `assets/${fileName}`;
  } catch (err) {
    console.error("Failed to save image to assets, falling back to base64:", err);
    return fileToBase64(file);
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

              saveImageToAssets(file, editor).then((src) => {
                if (coordinates) {
                  editor
                    .chain()
                    .focus()
                    .insertContentAt(coordinates.pos, {
                      type: "image",
                      attrs: { src },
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

                saveImageToAssets(file, editor).then((src) => {
                  editor
                    .chain()
                    .focus()
                    .setImage({ src })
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
    const { readImageBase64 } = await import("@/lib/tauri");
    const base64 = await readImageBase64(path);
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
          attrs: { src: base64 },
        })
        .run();
    }
  } catch (err) {
    console.error("Failed to load image from path:", err);
  }
}
