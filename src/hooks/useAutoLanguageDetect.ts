import { useEffect, useRef } from "react";
import type { Editor } from "@tiptap/react";
import { useAppStore } from "@/stores/app-store";
import { detectWritingLanguage, isManualLanguageOverrideActive } from "@/lib/language-detect";

const DEBOUNCE_MS = 2000;

function runDetection(editor: Editor) {
  if (isManualLanguageOverrideActive()) return;

  const text = editor.getText();
  const detected = detectWritingLanguage(text);
  if (!detected) return;

  const current = useAppStore.getState().settings.spellcheckLanguage;
  if (detected !== current) {
    useAppStore.getState().setSpellcheckLanguage(detected);
  }
}

/**
 * Automatically detects the writing language from the editor content and
 * keeps spellcheckLanguage in sync. Detection is debounced and suppressed
 * for 30 minutes after the user manually picks a language from the status bar.
 */
export function useAutoLanguageDetect(editor: Editor | null) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!editor) return;

    // Initial pass: detect language when a document is opened
    const initialTimer = setTimeout(() => runDetection(editor), 800);

    const schedule = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => runDetection(editor), DEBOUNCE_MS);
    };

    editor.on("update", schedule);
    return () => {
      clearTimeout(initialTimer);
      editor.off("update", schedule);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [editor]);
}
