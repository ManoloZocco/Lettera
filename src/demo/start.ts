/**
 * Puts the director to work in the demo window: the page directs it with
 * `postMessage`, the visitor takes over with a click or a key.
 */
import { audioManager } from "@/lib/audio";
import { ambientEngine, type AmbientTarget } from "@/lib/ambient-engine";
import { useAppStore } from "@/stores/app-store";
import { createDirector, createStage, type DemoMessage } from "./director";
import { createGhost } from "./ghost";
import { resetFor, scenes } from "./scenes";

/** KeyboardEvent.code of a typed character, for its key's sound. */
function codeOf(ch: string): string | null {
  if (ch === " ") return "Space";
  if (ch === "\n") return "Enter";
  const letter = ch.normalize("NFD")[0]!.toUpperCase();
  return /[A-Z]/.test(letter) ? `Key${letter}` : null;
}

export function startDirector(): void {
  const ghost = createGhost();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let soundOn = false;

  // Silent until the page turns the sound on: the app keeps its own volumes,
  // and what reaches the speakers is scaled here.
  let typingVolume = 0.5;
  const setTypingVolume = audioManager.setTypingVolume.bind(audioManager);
  audioManager.setTypingVolume = (volume: number) => {
    typingVolume = volume;
    setTypingVolume(soundOn ? volume : 0);
  };
  let ambientTarget: AmbientTarget | null = null;
  const applyAmbient = ambientEngine.apply.bind(ambientEngine);
  ambientEngine.apply = (target: AmbientTarget) => {
    ambientTarget = target;
    applyAmbient(soundOn ? target : { ...target, volume: 0 });
  };
  const post = (message: DemoMessage) => window.parent.postMessage(message, window.location.origin);

  const director = createDirector({
    scenes,
    reset: resetFor,
    post,
    origin: window.location.origin,
    stage: (signal) =>
      createStage({
        signal,
        reducedMotion,
        ghost,
        getView: () => useAppStore.getState().editor?.view ?? null,
        onKey: (ch) => soundOn && audioManager.playTyping(codeOf(ch)),
      }),
    onSound: (on) => {
      soundOn = on;
      audioManager.setTypingVolume(typingVolume);
      if (ambientTarget) ambientEngine.apply(ambientTarget);
      if (on) audioManager.unlock();
    },
  });
  audioManager.setTypingVolume(typingVolume);

  window.addEventListener("message", (event) => void director.receive(event));
  for (const type of ["pointerdown", "keydown"]) {
    document.addEventListener(
      type,
      (event) => {
        if (!event.isTrusted) return;
        director.takeOver();
        ghost.hide();
      },
      true,
    );
  }

  // Ready once the app has read its settings and drawn its first screen.
  const ready = () => {
    post({ lettera: "pronta" });
  };
  const unsubscribe = useAppStore.subscribe((state) => {
    if (!state.settings.welcomeSeen) return;
    unsubscribe();
    requestAnimationFrame(ready);
  });
  if (useAppStore.getState().settings.welcomeSeen) {
    unsubscribe();
    requestAnimationFrame(ready);
  }
}
