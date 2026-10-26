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
import { createVisitorGate, type PageScroll } from "./visitor";

/** KeyboardEvent.code of a typed character, for its key's sound. */
function codeOf(ch: string): string | null {
  if (ch === " ") return "Space";
  if (ch === "\n") return "Enter";
  const letter = ch.normalize("NFD")[0]!.toUpperCase();
  return /[A-Z]/.test(letter) ? `Key${letter}` : null;
}

declare global {
  interface Window {
    /** The page's sound switch, called inside its click so Safari lets the audio start. */
    letteraSuono?: (on: boolean) => void;
  }
}

export function startDirector(): void {
  const ghost = createGhost();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const framed = window.parent !== window;
  const gate = createVisitorGate();
  let soundOn = false;

  // A focus inside the window must not scroll the page around it.
  const focus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (options?: FocusOptions) {
    focus.call(this, { ...options, preventScroll: true });
  };

  // Silent until the page turns the sound on: the app keeps its own volumes,
  // and what reaches the speakers is scaled here. Muted, the ambient mix does
  // not play at all, so its recordings are not even decoded.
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
    applyAmbient(soundOn ? target : { ...target, playing: false });
  };
  const setSound = (on: boolean) => {
    soundOn = on;
    audioManager.setTypingVolume(typingVolume);
    if (ambientTarget) ambientEngine.apply(ambientTarget);
    if (on) {
      audioManager.unlock();
      ambientEngine.unlock();
    }
  };
  window.letteraSuono = setSound;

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
    onSound: setSound,
  });
  audioManager.setTypingVolume(typingVolume);

  window.addEventListener("message", (event) => {
    if (event.source !== window.parent) return;
    if (event.origin === window.location.origin && (event.data as { lettera?: string } | null)?.lettera === "scena") gate.leave();
    void director.receive(event);
  });

  const takeOver = () => {
    director.takeOver();
    ghost.hide();
  };
  document.addEventListener(
    "pointerdown",
    (event) => {
      if (!event.isTrusted) return;
      gate.arrive();
      takeOver();
    },
    true,
  );
  document.addEventListener(
    "keydown",
    (event) => {
      if (!event.isTrusted) return;
      const scroll = framed ? gate.key(event, window.parent.innerHeight) : null;
      if (!scroll) return takeOver();
      // A scene's focus took the key a reader uses to scroll: give it back.
      event.preventDefault();
      event.stopImmediatePropagation();
      scrollPage(scroll);
    },
    true,
  );
  // Only a Tab pressed on the page ends here without its keydown: the
  // visitor reached the window with the keyboard and means to use it.
  document.addEventListener(
    "keyup",
    (event) => {
      if (event.isTrusted && event.key === "Tab") gate.arrive();
    },
    true,
  );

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

/** Hands the keyboard back to the page and scrolls it as the key would have. */
function scrollPage(scroll: PageScroll): void {
  (document.activeElement as HTMLElement | null)?.blur();
  (window.frameElement as HTMLElement | null)?.blur();
  window.parent.focus();
  if ("by" in scroll) window.parent.scrollBy({ top: scroll.by });
  else window.parent.scrollTo({ top: scroll.to === "start" ? 0 : window.parent.document.documentElement.scrollHeight });
}
