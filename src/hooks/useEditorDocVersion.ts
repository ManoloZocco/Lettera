import { useEffect, useState } from "react";
import type { Editor } from "@tiptap/react";
import type { Transaction } from "@tiptap/pm/state";

/** How long typing has to pause before whole-document views recompute. */
const TYPING_SETTLE_MS = 250;

/**
 * A counter that bumps when the editor's document changes, for views that
 * re-derive something from the whole document (outline, word frequency).
 * Edits are debounced, so a burst of typing costs one recompute instead of one
 * per keystroke; a tab switch (an "update" with an empty transaction, see
 * notifyEditorContentSwapped) bumps at once so the view never shows the
 * previous document. With `enabled` false nothing is listened to.
 */
export function useEditorDocVersion(editor: Editor | null, enabled = true): number {
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!editor || !enabled) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const bump = () => {
      timer = null;
      setVersion((v) => v + 1);
    };
    const handleUpdate = ({ transaction }: { transaction: Transaction }) => {
      if (timer) clearTimeout(timer);
      if (transaction.docChanged) {
        timer = setTimeout(bump, TYPING_SETTLE_MS);
      } else {
        bump();
      }
    };
    editor.on("update", handleUpdate);
    return () => {
      editor.off("update", handleUpdate);
      if (timer) clearTimeout(timer);
    };
  }, [editor, enabled]);

  return version;
}
