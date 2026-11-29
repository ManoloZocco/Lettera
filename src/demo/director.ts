/**
 * The demo's director: the website asks for a scene with `postMessage`, the
 * director puts the app back in a clean state and acts the scene out with a
 * fake pointer and the editor's own input path. As soon as the visitor
 * touches the window the scene stops and the app is theirs.
 *
 * Page → demo: `{ lettera: "scena", nome }`, `{ lettera: "suono", acceso }`,
 * `{ lettera: "ferma" }` (the story left the screen).
 * Demo → page: `{ lettera: "pronta" }`, `{ lettera: "controllo" }`,
 * `{ lettera: "via", nome }` (the app is set for the scene, which starts now),
 * `{ lettera: "fine", nome }`.
 */
import { TextSelection } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import type { Ghost } from "./ghost";
import { keyCaps } from "./keys";
import { sleep } from "./wait";

export const SCENES = [
  "apertura",
  "forma",
  "blocchi",
  "formule",
  "diviso",
  "focus",
  "tastiere",
  "atmosfera",
  "sinonimi",
  "libro",
  "ogni-giorno",
  // Still pictures for the catalog of the website (scripts/sito/catture.mjs).
  "vetrina-scrivere",
  "vetrina-tabelle",
  "vetrina-formule",
  "vetrina-modalita",
  "vetrina-suoni",
  "vetrina-thesaurus",
  "vetrina-statistiche",
  "vetrina-progetti",
  "vetrina-compila",
  "vetrina-versioni",
  "vetrina-aspetto",
  "vetrina-palette",
  "vetrina-codice",
] as const;

export type SceneName = (typeof SCENES)[number];

export type DemoMessage =
  | { lettera: "pronta" }
  | { lettera: "controllo" }
  | { lettera: "via"; nome: SceneName }
  | { lettera: "fine"; nome: SceneName };

export interface Stage {
  /** Types `text` as the keyboard would: Markdown rules and smart typography apply; "\n" is Enter. */
  type(text: string): Promise<void>;
  /**
   * Types into a text box, or the source field of a formula or a diagram;
   * with `replace`, what the box held goes first, as when it is selected.
   */
  typeInField(field: HTMLElement, text: string, options?: { replace?: boolean }): Promise<void>;
  /** Brings `target` into sight first, when it is an element. */
  moveTo(target: Element | { x: number; y: number }): Promise<void>;
  /**
   * Scrolls the box around `target` until `target` is in sight, as a person
   * does before pointing at it: in a short window, as on a phone, it may be
   * past the edge. Only that box: scrollIntoView would move the page around
   * the window as well.
   */
  reveal(target: Element): Promise<void>;
  /** Moves to `target` and clicks it. */
  click(target: Element): Promise<void>;
  /**
   * Presses `key` on `target`, with the platform's command key when `mod`. A
   * shortcut shows its keys on screen: nothing else tells what happened.
   */
  press(target: Element, key: string, modifiers?: { mod?: boolean; shift?: boolean }): Promise<void>;
  /** Drags `source` with the mouse to the point `to`. */
  drag(source: Element, to: { x: number; y: number }): Promise<void>;
  wait(ms: number): Promise<void>;
  /** Selects document positions `from`..`to` in the editor. */
  select(from: number, to: number): void;
}

export type Scene = (stage: Stage) => Promise<void>;

export interface StageOptions {
  signal: AbortSignal;
  getView: () => EditorView | null;
  reducedMotion: boolean;
  ghost?: Ghost;
  /** Called for every character typed, e.g. to play its key's sound. */
  onKey?: (ch: string) => void;
}

export function createStage({ signal, getView, reducedMotion, ghost, onKey }: StageOptions): Stage {
  const check = () => signal.throwIfAborted();
  const wait = async (ms: number) => {
    check();
    if (!reducedMotion && ms > 0) await sleep(ms, signal);
  };

  // A human rhythm: a little slower after spaces and punctuation.
  const pause = (ch: string, i: number) => (/[\s,.;:!?»]/.test(ch) ? 120 : 45 + ((i * 37) % 50));

  const press = (view: EditorView, key: string) => {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
    if (!view.someProp("handleKeyDown", (f) => f(view, event))) view.dom.dispatchEvent(event);
  };

  const insert = (view: EditorView, ch: string) => {
    if (ch === "\n") return press(view, "Enter");
    const { from, to } = view.state.selection;
    const deflt = () => view.state.tr.insertText(ch, from, to);
    if (!view.someProp("handleTextInput", (f) => f(view, from, to, ch, deflt))) view.dispatch(deflt());
  };

  const centerOf = (target: Element | { x: number; y: number }) => {
    if (!(target instanceof Element)) return target;
    const r = target.getBoundingClientRect();
    return { x: r.left + Math.min(r.width / 2, 40), y: r.top + r.height / 2 };
  };

  const reveal = async (target: Element) => {
    let box = target.parentElement;
    while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
    if (!box) return;
    const inner = target.getBoundingClientRect();
    const outer = box.getBoundingClientRect();
    const margin = 24;
    if (inner.bottom > outer.bottom) box.scrollTop += inner.bottom - outer.bottom + margin;
    else if (inner.top < outer.top) box.scrollTop -= outer.top - inner.top + margin;
    else return;
    await wait(250);
  };

  const moveTo = async (target: Element | { x: number; y: number }, ms = 650) => {
    check();
    if (target instanceof Element) await reveal(target);
    if (!ghost || reducedMotion) return;
    const { x, y } = centerOf(target);
    await ghost.moveTo(x, y, ms, signal);
  };

  /**
   * Moves the pointer off the column of text before typing, to the margin
   * beside the caret: over the column it sits on the lines and distracts.
   */
  const clearCaret = async (view: EditorView) => {
    // Where the previous scene may have left it, too.
    const pointer = ghost?.position();
    if (!pointer) return;
    const caret = view.coordsAtPos(view.state.selection.head);
    const column = (view.dom.firstElementChild ?? view.dom).getBoundingClientRect();
    if (pointer.x < column.left - 24 || pointer.x > column.right + 24) return;
    await moveTo({ x: Math.min(window.innerWidth - 36, column.right + 48), y: caret.bottom + 18 }, 400);
  };

  return {
    wait,
    moveTo,
    reveal,
    async type(text) {
      const view = getView();
      if (view) await clearCaret(view);
      let i = 0;
      for (const ch of text) {
        check();
        const view = getView();
        if (view) insert(view, ch);
        onKey?.(ch);
        await wait(pause(ch, i++));
      }
    },
    async typeInField(field, text, { replace = false } = {}) {
      // A React text box keeps its own value: it is set the way the browser sets it.
      const box = field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement ? field : null;
      const setValue = box && Object.getOwnPropertyDescriptor(Object.getPrototypeOf(box), "value")?.set;
      const write = (value: string) => {
        if (box) setValue?.call(box, value);
        else field.textContent = value;
        field.dispatchEvent(new Event("input", { bubbles: true }));
      };
      if (replace) write("");
      let i = 0;
      for (const ch of text) {
        check();
        write((box ? box.value : (field.textContent ?? "")) + ch);
        if (!box) {
          // The caret follows the text, as it does when the keys type it.
          const selection = field.ownerDocument.getSelection();
          if (selection && field.contains(selection.anchorNode)) {
            selection.selectAllChildren(field);
            selection.collapseToEnd();
          }
        }
        onKey?.(ch);
        await wait(pause(ch, i++));
      }
    },
    async click(target) {
      await moveTo(target);
      if (ghost && !reducedMotion) await ghost.press(signal);
      check();
      for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
        const Event = type.startsWith("pointer") && typeof PointerEvent !== "undefined" ? PointerEvent : MouseEvent;
        target.dispatchEvent(new Event(type, { bubbles: true, cancelable: true, ...centerOf(target) }));
      }
    },
    async press(target, key, { mod = false, shift = false } = {}) {
      check();
      if ((mod || shift) && ghost && !reducedMotion) {
        const combo = [mod && "Ctrl", shift && "Shift", key.length === 1 ? key.toUpperCase() : key].filter(Boolean).join("+");
        ghost.keys(keyCaps(combo));
      }
      const code = key.length === 1 ? `Key${key.toUpperCase()}` : key;
      // Both command keys: the app reads ⌘ on macOS and Ctrl elsewhere.
      const init = { key, code, metaKey: mod, ctrlKey: mod, shiftKey: shift, bubbles: true, cancelable: true };
      target.dispatchEvent(new KeyboardEvent("keydown", init));
      target.dispatchEvent(new KeyboardEvent("keyup", init));
    },
    async drag(source, to) {
      await moveTo(source);
      const from = centerOf(source);
      const at = (x: number, y: number) => ({ clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0 });
      source.dispatchEvent(new MouseEvent("mousedown", at(from.x, from.y)));
      const steps = reducedMotion ? 1 : 14;
      for (let i = 1; i <= steps; i++) {
        check();
        const x = from.x + ((to.x - from.x) * i) / steps;
        const y = from.y + ((to.y - from.y) * i) / steps;
        window.dispatchEvent(new MouseEvent("mousemove", at(x, y)));
        if (ghost && !reducedMotion) await ghost.moveTo(x, y, 45, signal);
      }
      window.dispatchEvent(new MouseEvent("mouseup", at(to.x, to.y)));
    },
    select(from, to) {
      const view = getView();
      if (!view) return;
      view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, from, to)));
    },
  };
}

export interface DirectorOptions {
  scenes: Partial<Record<SceneName, Scene>>;
  /** Puts the app back as the scene expects to find it; `signal` stops the scene. */
  reset: (name: SceneName, signal: AbortSignal) => Promise<void>;
  post: (message: DemoMessage) => void;
  /** The origin of the page allowed to direct the demo. */
  origin: string;
  stage: (signal: AbortSignal) => Stage;
  onSound?: (on: boolean) => void;
}

export function createDirector({ scenes, reset, post, origin, stage, onSound }: DirectorOptions) {
  let current: AbortController | null = null;
  let running: Promise<void> = Promise.resolve();

  // The new scene takes the stage at once, and waits for the previous one to
  // leave: a burst of requests, or a click meanwhile, stops the ones queued.
  function run(name: SceneName, scene: Scene): Promise<void> {
    current?.abort();
    const controller = new AbortController();
    current = controller;
    const previous = running;
    running = (async () => {
      await previous;
      if (controller.signal.aborted) return;
      await reset(name, controller.signal);
      if (controller.signal.aborted) return;
      post({ lettera: "via", nome: name });
      await scene(stage(controller.signal));
      if (!controller.signal.aborted) post({ lettera: "fine", nome: name });
    })().catch((err: unknown) => {
      if ((err as Error)?.name !== "AbortError") console.error(`Scena «${name}»:`, err);
    });
    return running;
  }

  return {
    /** Handles a message from the page. */
    receive(event: { origin: string; data: unknown }): Promise<void> {
      if (event.origin !== origin) return Promise.resolve();
      const data = event.data as { lettera?: string; nome?: string; acceso?: boolean } | null;
      if (data?.lettera === "suono") onSound?.(Boolean(data.acceso));
      // The story left the screen: nothing plays where nobody looks.
      if (data?.lettera === "ferma") current?.abort();
      if (data?.lettera !== "scena") return Promise.resolve();
      const scene = scenes[data.nome as SceneName];
      return scene ? run(data.nome as SceneName, scene) : Promise.resolve();
    },
    /** The visitor touched the window: the scene stops where it is. */
    takeOver() {
      if (!current || current.signal.aborted) return;
      current.abort();
      post({ lettera: "controllo" });
    },
  };
}
