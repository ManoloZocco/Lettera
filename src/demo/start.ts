/**
 * Puts the director to work in the demo window: the page directs it with
 * `postMessage`, the visitor takes over with a click or a key.
 */
import { audioManager } from "@/lib/audio";
import { useAppStore } from "@/stores/app-store";
import { createDirector, createStage, type DemoMessage } from "./director";
import { createGhost } from "./ghost";
import { resetFor, scenes } from "./scenes";
import { setSound, soundIsOn } from "./sound";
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

  // A focus inside the window must not scroll the page around it.
  const focus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (options?: FocusOptions) {
    focus.call(this, { ...options, preventScroll: true });
  };
  window.letteraSuono = setSound;

  // A block, not a tail call: Safari drops a tail-called frame from the
  // stack, and with it the window the page sees as the sender.
  const post = (message: DemoMessage) => {
    window.parent.postMessage(message, window.location.origin);
  };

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
        onKey: (ch) => soundIsOn() && audioManager.strikeTyping(codeOf(ch)),
      }),
    onSound: setSound,
  });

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
  const ready = () => requestAnimationFrame(() => post({ lettera: "pronta" }));
  if (useAppStore.getState().settings.welcomeSeen) ready();
  else {
    const unsubscribe = useAppStore.subscribe((state) => {
      if (!state.settings.welcomeSeen) return;
      unsubscribe();
      ready();
    });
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
