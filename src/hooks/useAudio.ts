import { useEffect } from "react";
import type { Transaction } from "@tiptap/pm/state";
import { useAppStore } from "@/stores/app-store";
import { audioManager } from "@/lib/audio";

export function useAudio() {
  const editor = useAppStore((s) => s.editor);
  const { 
    typingSound, 
    ambientSound, 
    typingVolume, 
    ambientVolume 
  } = useAppStore((s) => s.settings);

  // Sync volumes
  useEffect(() => {
    audioManager.setTypingVolume(typingVolume);
  }, [typingVolume]);

  useEffect(() => {
    audioManager.setAmbientVolume(ambientVolume);
  }, [ambientVolume]);

  // Handle ambient sound change
  useEffect(() => {
    audioManager.startAmbient(ambientSound);
    return () => audioManager.stopAmbient();
  }, [ambientSound]);

  // Handle typing sound change (pre-load)
  useEffect(() => {
    audioManager.loadTypingSound(typingSound);
  }, [typingSound]);

  // Listen to editor keypresses
  useEffect(() => {
    if (!editor || typingSound === "none") return;

    const handleTransaction = ({ transaction }: { transaction: Transaction }) => {
      // Play sound only if document content actually changed (chars added/removed)
      // and it's not just a selection change or meta change
      if (transaction.docChanged && !transaction.getMeta("preventAudio")) {
        // Simple check: if steps added content or changed structure
        const hasContentChange = transaction.steps.some((step) =>
          step.constructor.name === "ReplaceStep" || step.constructor.name === "ReplaceAroundStep"
        );
        
        if (hasContentChange) {
          audioManager.playTyping();
        }
      }
    };

    editor.on("transaction", handleTransaction);
    return () => {
      editor.off("transaction", handleTransaction);
    };
  }, [editor, typingSound]);
}
