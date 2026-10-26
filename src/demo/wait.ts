/**
 * What a scene waits for: the app to show something, an element, a text.
 * Every wait listens to the stop of the scene on stage, so a click of the
 * visitor ends it at once instead of after the longest timeout.
 */
let active: AbortSignal | undefined;

/** The scene now on stage: its stop ends every wait. */
export function onStage(signal: AbortSignal): void {
  active = signal;
}

/** Waits until `ready` is true, up to `ms`. */
export async function until(ready: () => boolean, ms = 3000): Promise<void> {
  for (let t = 0; t < ms && !ready(); t += 50) {
    active?.throwIfAborted();
    await new Promise((r) => setTimeout(r, 50));
  }
  active?.throwIfAborted();
}

/** The first element matching `selector`, once it is there. */
export async function find<T extends Element = HTMLElement>(selector: string, ms = 3000): Promise<T> {
  await until(() => document.querySelector(selector) !== null, ms);
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Nella scena manca ${selector}`);
  return el;
}

/** The first element matching `selector` that holds `text` (all of it, when `exact`). */
export async function findText(selector: string, text: string, { exact = false, ms = 3000 } = {}): Promise<HTMLElement> {
  const matches = (el: HTMLElement) => (exact ? el.textContent?.trim() === text : el.textContent?.includes(text));
  const pick = () => [...document.querySelectorAll<HTMLElement>(selector)].find(matches);
  await until(() => Boolean(pick()), ms);
  const el = pick();
  if (!el) throw new Error(`Nella scena manca «${text}» (${selector})`);
  return el;
}
