import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { useAppStore } from "@/stores/app-store";
import { markdownToHtml } from "@/lib/markdown";

const snippetExpanderKey = new PluginKey("snippetExpander");

/**
 * TipTap extension that watches for snippet triggers.
 *
 * When the user types a trigger and presses Tab → expand, no trailing char.
 * When the user types a trigger and presses Space → expand + trailing space.
 */
export const SnippetExpander = Extension.create({
  name: "snippetExpander",

  addProseMirrorPlugins() {
    const editor = this.editor;

    return [
      new Plugin({
        key: snippetExpanderKey,
        props: {
          handleKeyDown(view, event) {
            if (event.key !== "Tab" && event.key !== " ") return false;

            const snippets = useAppStore.getState().snippets;
            if (snippets.length === 0) return false;

            const { state } = view;
            const { $from } = state.selection;

            // Only in empty (collapsed) selections
            if (!state.selection.empty) return false;

            // Get text of the current text block up to cursor
            const textBefore = $from.parent.textBetween(
              0,
              $from.parentOffset,
              undefined,
              "\ufffc",
            );

            // Check each snippet trigger (longest match first to avoid prefix collisions)
            const sortedSnippets = [...snippets].sort(
              (a, b) => b.trigger.length - a.trigger.length,
            );

            for (const snippet of sortedSnippets) {
              if (!textBefore.endsWith(snippet.trigger)) continue;

              // Ensure trigger is at word boundary (start of line or preceded by whitespace)
              const charBefore =
                textBefore.length > snippet.trigger.length
                  ? textBefore[textBefore.length - snippet.trigger.length - 1]
                  : undefined;

              if (charBefore !== undefined && !/\s/.test(charBefore)) continue;

              event.preventDefault();

              // Calculate the range to replace (trigger text)
              const triggerStart = $from.pos - snippet.trigger.length;
              const triggerEnd = $from.pos;

              // Convert snippet markdown content to HTML for insertion
              const html = markdownToHtml(snippet.content);

              // Delete trigger and insert expanded content
              editor
                .chain()
                .focus()
                .deleteRange({ from: triggerStart, to: triggerEnd })
                .insertContent(html)
                .run();

              // If Space was pressed, insert a trailing space
              if (event.key === " ") {
                editor.chain().focus().insertContent(" ").run();
              }

              return true;
            }

            return false;
          },
        },
      }),
    ];
  },
});
