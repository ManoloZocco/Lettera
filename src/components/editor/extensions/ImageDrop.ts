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
              const reader = new FileReader();
              reader.onload = () => {
                const base64 = reader.result as string;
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
              };
              reader.readAsDataURL(file);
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

                const reader = new FileReader();
                reader.onload = () => {
                  const base64 = reader.result as string;
                  editor
                    .chain()
                    .focus()
                    .setImage({ src: base64 })
                    .run();
                };
                reader.readAsDataURL(file);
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
