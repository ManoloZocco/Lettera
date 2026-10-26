/**
 * `@tauri-apps/api/event` in the demo build: the same functions, delivered
 * inside the page. The real ones register their callbacks with Tauri, and
 * there is no Tauri here.
 */
import type { EventCallback, UnlistenFn } from "@tauri-apps/api/event";

export { TauriEvent } from "@tauri-apps/api/event";
export type { Event, EventCallback, EventName, UnlistenFn } from "@tauri-apps/api/event";

const listeners = new Map<string, Set<EventCallback<unknown>>>();
let nextId = 1;

export async function listen<T>(event: string, handler: EventCallback<T>): Promise<UnlistenFn> {
  const set = listeners.get(event) ?? new Set();
  listeners.set(event, set);
  set.add(handler as EventCallback<unknown>);
  return () => void set.delete(handler as EventCallback<unknown>);
}

export async function once<T>(event: string, handler: EventCallback<T>): Promise<UnlistenFn> {
  const stop = await listen<T>(event, (e) => {
    stop();
    handler(e);
  });
  return stop;
}

export async function emit(event: string, payload?: unknown): Promise<void> {
  for (const handler of [...(listeners.get(event) ?? [])]) handler({ event, id: nextId++, payload });
}

/** There is one window in the demo: every target is this page. */
export async function emitTo(_target: unknown, event: string, payload?: unknown): Promise<void> {
  await emit(event, payload);
}
