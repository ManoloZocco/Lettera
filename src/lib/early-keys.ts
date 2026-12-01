import type { EditorView } from "@tiptap/pm/view";
import type { EditorView as CodeMirrorView } from "@codemirror/view";

/**
 * Keys typed before the editor exists.
 *
 * Between the window appearing and the editor taking the caret there are a
 * few tenths of a second in which WebKit hands keys to an empty page, and
 * they were lost. public/boot.js keeps them from the moment the page exists
 * (characters, Enter and Backspace, never shortcuts or navigation); the first
 * view that can take text replays them, in order, where its caret is.
 */
declare global {
  interface Window {
    __letteraTakeEarlyKeys?: () => string[];
  }
}

/** The keys kept so far, once: from then on keys reach the page as usual. */
export function takeEarlyKeys(): string[] {
  const take = typeof window === "undefined" ? undefined : window.__letteraTakeEarlyKeys;
  if (!take) return [];
  window.__letteraTakeEarlyKeys = undefined;
  return take();
}

/**
 * Whether a view that just opened may take the caret and the kept keys:
 * nothing else has the caret, or the view has it already (TipTap may have put
 * it in first). Never away from a field the user is typing in.
 */
export function mayTakeCaret(view: Element): boolean {
  const focused = document.activeElement;
  return !focused || focused === document.body || view.contains(focused);
}

export interface KeySink {
  text(ch: string): void;
  enter(): void;
  backspace(): void;
}

/** Takes the kept keys and types them into `sink`, in order. */
export function deliverEarlyKeys(sink: KeySink): void {
  replayEarlyKeys(takeEarlyKeys(), sink);
}

export function replayEarlyKeys(keys: readonly string[], sink: KeySink): void {
  for (const key of keys) {
    if (key === "Enter") sink.enter();
    else if (key === "Backspace") sink.backspace();
    else sink.text(key);
  }
}

/**
 * Text goes through `handleTextInput`, so input rules apply ("# " is a
 * heading, quotes turn typographic); Enter and Backspace through the editor's
 * key handlers, as if pressed.
 */
export function proseMirrorKeySink(view: EditorView): KeySink {
  const press = (key: string) => {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
    return view.someProp("handleKeyDown", (f) => f(view, event)) ?? false;
  };
  return {
    text(ch) {
      const { from, to } = view.state.selection;
      const insert = () => view.state.tr.insertText(ch, from, to);
      if (!view.someProp("handleTextInput", (f) => f(view, from, to, ch, insert))) view.dispatch(insert());
    },
    enter() {
      if (!press("Enter")) view.dispatch(view.state.tr.split(view.state.selection.from).scrollIntoView());
    },
    backspace() {
      // The editor's own rules first (joining blocks, leaving a list); the
      // character itself is what the browser deletes on a real key press.
      if (press("Backspace")) return;
      const { empty, from, to, $from } = view.state.selection;
      if (!empty) view.dispatch(view.state.tr.deleteSelection());
      else if ($from.parentOffset > 0) view.dispatch(view.state.tr.delete(from - 1, to));
    },
  };
}

/** Plain text at the caret: the code view has no input rules to honour. */
export function codeMirrorKeySink(view: CodeMirrorView): KeySink {
  return {
    text: (ch) => view.dispatch(view.state.replaceSelection(ch)),
    enter: () => view.dispatch(view.state.replaceSelection(view.state.lineBreak)),
    backspace: () => {
      const { from, to, empty } = view.state.selection.main;
      if (empty && from === 0) return;
      view.dispatch({ changes: { from: empty ? from - 1 : from, to }, selection: { anchor: empty ? from - 1 : from } });
    },
  };
}
