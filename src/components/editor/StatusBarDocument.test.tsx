import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import CharacterCount from "@tiptap/extension-character-count";

vi.mock("@tauri-apps/api/core", () => ({ Channel: class {}, invoke: vi.fn(() => Promise.resolve([])) }));

// A stand-in that counts its renders: as a plain child of the status bar, it
// renders again whenever the bar itself does.
const pomodoroRenders = vi.hoisted(() => ({ count: 0 }));
vi.mock("./StatusBarPomodoro", () => ({
  StatusBarPomodoro: () => {
    pomodoroRenders.count++;
    return null;
  },
}));

import "@/i18n";
import { useAppStore } from "@/stores/app-store";
import { useCursorStore } from "@/stores/cursor-store";
import { StatusBar } from "./StatusBar";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let container: HTMLDivElement;
let editor: Editor;

function render(paneIndex?: 0 | 1) {
  act(() => root.render(<StatusBar editor={editor as never} paneIndex={paneIndex} />));
}

beforeEach(() => {
  useAppStore.setState(useAppStore.getInitialState());
  useCursorStore.setState(useCursorStore.getInitialState());
  editor = new Editor({ extensions: [StarterKit, CharacterCount], content: "<p>Ciao a tutti</p>" });
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  pomodoroRenders.count = 0;
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  editor.destroy();
});

describe("StatusBar document parts", () => {
  it("counts words and characters as the user types, and the selection's own", () => {
    render();
    expect(container.textContent).toContain("3 parole");
    expect(container.textContent).toContain("12 caratteri");

    act(() => editor.commands.insertContentAt(editor.state.doc.content.size - 1, " e buona sera"));
    expect(container.textContent).toContain("6 parole");

    act(() => editor.commands.setTextSelection({ from: 1, to: 5 }));
    const highlighted = [...container.querySelectorAll('[aria-hidden="true"].text-primary')].map((el) => el.textContent);
    expect(highlighted).toEqual(["(1)", "(4)"]);
  });

  it("shows the counts of the other pane's editor as soon as it becomes active", () => {
    render(0);
    const other = new Editor({ extensions: [StarterKit, CharacterCount], content: "<p>Uno due tre quattro cinque</p>" });
    act(() => root.render(<StatusBar editor={other as never} paneIndex={1} />));
    expect(container.textContent).toContain("5 parole");
    other.destroy();
  });

  it("shows the cursor position of its pane and opens Go to line", () => {
    useAppStore.setState({ activePaneIndex: 1 });
    useCursorStore.getState().setPaneCursorPosition(1, { line: 3, col: 9 });
    render();
    const button = container.querySelector<HTMLButtonElement>('button[title="Vai alla riga…"]')!;
    expect(button.textContent).toBe("Rg 3 · Col 9");

    act(() => useCursorStore.getState().setPaneCursorPosition(1, { line: 4, col: 2 }));
    expect(button.textContent).toBe("Rg 4 · Col 2");

    act(() => button.click());
    expect(useAppStore.getState().goToLineRequest).not.toBeNull();
  });

  it("moves the daily goal with the words written in the session", () => {
    useAppStore.setState({ editor: editor as never });
    useAppStore.getState().setDailyWordGoal(4);
    render();
    const progress = () => container.querySelector('[role="progressbar"]')!.getAttribute("aria-valuenow");
    const before = Number(progress());

    act(() => editor.commands.insertContentAt(editor.state.doc.content.size - 1, " due parole"));
    expect(Number(progress())).toBe(before + 2);
  });

  it("re-renders only the document parts on a keystroke, not the whole bar", () => {
    render();
    const renders = pomodoroRenders.count;
    act(() => {
      editor.commands.insertContentAt(editor.state.doc.content.size - 1, " altro");
      useCursorStore.getState().setPaneCursorPosition(0, { line: 1, col: 20 });
    });
    expect(container.textContent).toContain("4 parole");
    expect(container.textContent).toContain("Col 20");
    expect(pomodoroRenders.count).toBe(renders);
  });
});
