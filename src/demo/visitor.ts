/**
 * Who the keyboard belongs to. A scene focuses the editor, and the window
 * would take the keys a reader uses to scroll the page: until the visitor
 * clicks in the window, reaches it with Tab or types in it, those keys
 * scroll the page around it instead.
 */
export type PageScroll = { by: number } | { to: "start" | "end" };

type Key = Pick<KeyboardEvent, "key" | "shiftKey" | "metaKey" | "ctrlKey" | "altKey">;

/** What `key` does to a page `height` pixels tall, if it scrolls it. */
function scrollOf({ key, shiftKey }: Key, height: number): PageScroll | null {
  const page = Math.round(height * 0.85);
  switch (key) {
    case " ":
      return { by: shiftKey ? -page : page };
    case "PageDown":
      return { by: page };
    case "PageUp":
      return { by: -page };
    case "ArrowDown":
      return { by: 40 };
    case "ArrowUp":
      return { by: -40 };
    case "Home":
      return { to: "start" };
    case "End":
      return { to: "end" };
    default:
      return null;
  }
}

export function createVisitorGate() {
  let here = false;
  return {
    here: () => here,
    /** The visitor clicked in the window, or reached it with Tab. */
    arrive() {
      here = true;
    },
    /** A new scene: the page directs the window again. */
    leave() {
      here = false;
    },
    /** The scroll the page should make for `key`, or null when the key is the visitor's. */
    key(event: Key, height: number): PageScroll | null {
      const modified = event.metaKey || event.ctrlKey || event.altKey;
      const scroll = here || modified ? null : scrollOf(event, height);
      if (!scroll) here = true;
      return scroll;
    },
  };
}
