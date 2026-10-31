import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@/i18n";
import { useAppStore, type Tab } from "@/stores/app-store";
import { markdownToRichTab } from "@/lib/markdown";
import { notifyCodeScroll, notifyCodeTextChange, registerCodeView, type CodeViewHandle } from "@/lib/code-view-registry";
import { MarkdownPreview } from "./MarkdownPreview";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(async () => null), convertFileSrc: (p: string) => p }));
vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));

// The rendering helper is wrapped, not replaced: the real output is rendered,
// and the wrapper only counts calls, which is how the render count is observed.
vi.mock("@/lib/markdown", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/markdown")>();
  return {
    ...actual,
    markdownToRichTab: vi.fn(actual.markdownToRichTab),
  };
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SOURCE_ID = "source-1";
const PREVIEW_ID = "preview-1";
const PATH = "/notes/doc.md";
/** Italian strings from src/locales/it.json (the i18n default language). */
const LABEL = "Anteprima Markdown";
const CLOSED = "Il sorgente di questa anteprima è stato chiuso.";
const SCROLL_LABEL = "Scorrimento sincronizzato";
/** Longer than the 150 ms grouping window, so every pending render has landed. */
const SETTLE_MS = 1000;

function sourceTab(content: string): Tab {
  return {
    id: SOURCE_ID,
    path: PATH,
    title: "doc",
    content,
    isUnsaved: false,
    kind: "code",
    codeLanguage: "markdown",
  };
}

function previewTab(): Tab {
  return {
    id: PREVIEW_ID,
    path: PATH,
    title: "doc",
    content: "",
    isUnsaved: false,
    kind: "preview",
    previewSourceId: SOURCE_ID,
  };
}

function setTabs(tabs: Tab[]): void {
  useAppStore.setState({
    panes: [{ tabs, activeTabId: tabs[0]?.id ?? null }, { tabs: [], activeTabId: null }],
    tabs,
    activeTabId: tabs[0]?.id ?? null,
    activePaneIndex: 0,
  });
}

function storedTab(id: string): Tab | undefined {
  return useAppStore
    .getState()
    .panes.flatMap((pane) => pane.tabs)
    .find((tab) => tab.id === id);
}

function codeViewHandle(text: string): CodeViewHandle {
  return {
    getText: () => text,
    undo: vi.fn(),
    redo: vi.fn(),
    openSearch: vi.fn(),
    gotoLine: vi.fn(),
    revealLine: vi.fn(),
    replaceText: vi.fn(),
    setReadOnly: vi.fn(),
  };
}

let root: Root | null = null;
let container: HTMLDivElement;
let unregisterView: (() => void) | null = null;

function mount(): void {
  root = createRoot(container);
  act(() => {
    root!.render(<MarkdownPreview sourceId={SOURCE_ID} path={PATH} />);
  });
}

function unmount(): void {
  const current = root!;
  root = null;
  act(() => {
    current.unmount();
  });
}

function settle(): void {
  act(() => {
    vi.advanceTimersByTime(SETTLE_MS);
  });
}

function advance(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

/**
 * A change of the source text, as its code view reports it: the view now holds
 * `text`, and says so. The preview reads the text from the view itself.
 */
function notify(text: string): void {
  unregisterView?.();
  unregisterView = registerCodeView(0, SOURCE_ID, codeViewHandle(text));
  act(() => {
    notifyCodeTextChange(SOURCE_ID);
  });
}

function heading(): string | null {
  return container.querySelector("h1")?.textContent ?? null;
}

function closedMessageShown(): boolean {
  return container.textContent?.includes(CLOSED) ?? false;
}

function renderCount(): number {
  return vi.mocked(markdownToRichTab).mock.calls.length;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(markdownToRichTab).mockClear();
  useAppStore.setState(useAppStore.getInitialState());
  setTabs([sourceTab("# Titolo"), previewTab()]);
  container = document.createElement("div");
  document.body.appendChild(container);
});

afterEach(() => {
  if (root) unmount();
  container.remove();
  unregisterView?.();
  unregisterView = null;
  vi.useRealTimers();
});

describe("MarkdownPreview", () => {
  describe("rendering the source text", () => {
    // Spec: the source text is rendered from Markdown to HTML; `# Titolo` is a level-1 heading.
    it("renders the source's Markdown as HTML", () => {
      mount();
      settle();
      expect(heading()).toBe("Titolo");
    });

    // Spec: `data-testid`, `role="document"` and `aria-label={t("markdownPreview.label")}` on the outer container.
    it("is a labelled document region holding the rendered text", () => {
      mount();
      settle();
      const region = container.querySelector('[data-testid="markdown-preview"]');
      expect(region).not.toBeNull();
      expect(region!.getAttribute("role")).toBe("document");
      expect(region!.getAttribute("aria-label")).toBe(LABEL);
      expect(region!.querySelector("h1")?.textContent).toBe("Titolo");
    });

    // Spec: the scrolling container has this exact className, with the editor surface div inside it.
    it("uses the editor surface structure: a scrolling container with the content box inside", () => {
      mount();
      settle();
      const scroller = container.querySelector(".scrollbar-auto-hide");
      expect(scroller).not.toBeNull();
      expect(scroller!.getAttribute("class")).toBe("flex-1 overflow-y-auto scrollbar-auto-hide relative");
      const box = Array.from(scroller!.children).find((child) => child.classList.contains("editor-content-box"));
      expect(box).toBeDefined();
      expect(box!.classList.contains("mx-auto")).toBe(true);
      expect(box!.classList.contains("py-12")).toBe(true);
      expect(box!.querySelector("h1")?.textContent).toBe("Titolo");
    });

    // Spec: `editable: false` in useEditor, so the rendered text is read-only.
    it("is not editable", () => {
      mount();
      settle();
      expect(container.querySelector(".ProseMirror")?.getAttribute("contenteditable")).toBe("false");
    });

    // Spec: the starting text is `liveCodeText(sourceId)` when a code view shows the source.
    it("starts from the live text of the code view showing the source", () => {
      unregisterView = registerCodeView(0, SOURCE_ID, codeViewHandle("# Vivo"));
      mount();
      settle();
      expect(heading()).toBe("Vivo");
    });

    // Spec: without a live view, the starting text is the stored content of the source tab.
    it("falls back to the stored content of the source tab when no code view shows it", () => {
      setTabs([sourceTab("# Salvato"), previewTab()]);
      mount();
      settle();
      expect(heading()).toBe("Salvato");
    });

    // Spec: the frontmatter is set aside with extractFrontmatter and never shown.
    it("does not show the frontmatter", () => {
      setTabs([sourceTab("---\ntitle: Segreto\n---\n\n# Titolo"), previewTab()]);
      mount();
      settle();
      expect(heading()).toBe("Titolo");
      const text = container.textContent ?? "";
      expect(text).not.toContain("Segreto");
      expect(text).not.toContain("title:");
      expect(text).not.toContain("---");
    });

    // Spec: html = resolveImagePaths(markdownToHtml(body), getFolderPath(path)): the folder of the document is used.
    it("resolves relative image paths against the folder of the document", () => {
      setTabs([sourceTab("![logo](img/logo.png)"), previewTab()]);
      mount();
      settle();
      // The rendered HTML is what the editor shows: the image points into the document's folder.
      const results = vi.mocked(markdownToRichTab).mock.results;
      const rendered = results[results.length - 1]!.value;
      expect(rendered.content).toContain('data-relative-src="img/logo.png"');
      expect(rendered.content).toContain('src="localfile://localhost/notes/img/logo.png"');
    });
  });

  describe("updates of the source text", () => {
    // Spec: a notified change is applied after 150 ms, and not before.
    it("applies a notified change after 150 ms, not before", () => {
      mount();
      settle();
      notify("# Nuovo");
      advance(149);
      expect(heading()).toBe("Titolo");
      advance(1);
      expect(heading()).toBe("Nuovo");
    });

    // Spec: the grouping is a debounce with setTimeout: a later change restarts the wait.
    it("restarts the 150 ms wait when another change arrives within it", () => {
      mount();
      settle();
      notify("# Primo");
      advance(100);
      notify("# Secondo");
      advance(100);
      expect(heading()).toBe("Titolo");
      advance(50);
      expect(heading()).toBe("Secondo");
    });

    // Spec: updates are grouped, so a burst of changes produces one render with the last text.
    it("groups a burst of changes into a single render of the last text", () => {
      mount();
      settle();
      const before = renderCount();
      for (const text of ["# Uno", "# Due", "# Tre", "# Quattro", "# Cinque"]) {
        notify(text);
        advance(20);
      }
      settle();
      expect(renderCount() - before).toBe(1);
      expect(heading()).toBe("Cinque");
    });

    // Spec: the preview also follows the stored content of the source tab (save, reload from disk).
    it("follows a change of the stored content of the source tab", () => {
      mount();
      settle();
      act(() => {
        setTabs([sourceTab("# Salvato"), previewTab()]);
      });
      settle();
      expect(heading()).toBe("Salvato");
    });

    // Spec: no render again when the text has not changed. A real change is rendered first, as a control.
    it("does not render again when the text has not changed", () => {
      mount();
      settle();
      notify("# Nuovo");
      advance(150);
      expect(heading()).toBe("Nuovo");
      const before = renderCount();
      notify("# Nuovo");
      settle();
      expect(renderCount()).toBe(before);
    });

    // Spec: the pending update is cancelled on unmount.
    it("cancels a pending update when it unmounts", () => {
      mount();
      settle();
      notify("# Dopo");
      unmount();
      const before = renderCount();
      settle();
      expect(renderCount()).toBe(before);
    });

    // Spec: the preview keeps its scroll position across updates (saved and restored around setContent).
    it("keeps its scroll position when the text changes", () => {
      mount();
      settle();
      const scroller = container.querySelector<HTMLElement>(".scrollbar-auto-hide")!;
      scroller.scrollTop = 240;
      notify("# Titolo\n\nTesto nuovo");
      advance(150);
      expect(scroller.scrollTop).toBe(240);
    });
  });

  describe("source tab state", () => {
    // Spec: when the source tab no longer exists in the store, a message replaces the editor.
    it("shows the closed message when the source tab is not in the store", () => {
      setTabs([previewTab()]);
      mount();
      settle();
      expect(closedMessageShown()).toBe(true);
      expect(container.querySelector(".ProseMirror")).toBeNull();
    });

    // Spec: the same happens when the source tab is closed while the preview is shown.
    it("shows the closed message when the source tab is closed while shown", () => {
      mount();
      settle();
      expect(closedMessageShown()).toBe(false);
      act(() => {
        setTabs([previewTab()]);
      });
      settle();
      expect(closedMessageShown()).toBe(true);
    });

    // Spec: the preview never marks its tab as edited and never changes its stored content.
    it("never marks the preview tab as unsaved", () => {
      mount();
      settle();
      notify("# Cambiato");
      advance(150);
      const preview = storedTab(PREVIEW_ID);
      expect(preview?.isUnsaved).toBe(false);
      expect(preview?.content).toBe("");
    });

    // Spec: setEditorForPane must not be called, so the store keeps no editor for the panes.
    it("does not register its editor in the store", () => {
      mount();
      settle();
      const state = useAppStore.getState();
      expect(state.editorsByPane).toEqual([null, null]);
      expect(state.editor).toBeNull();
    });
  });

  describe("scroll sync", () => {
    /** Forty source lines, with headings on lines 1, 10 and 20. */
    const SOURCE_WITH_HEADINGS = (() => {
      const lines = Array.from({ length: 40 }, (_, i) => `riga ${i + 1}`);
      lines[0] = "# Uno";
      lines[9] = "## Due";
      lines[19] = "### Tre";
      return lines.join("\n");
    })();
    /** Where each heading sits in the content of the container, in pixels. */
    const HEADING_CONTENT_TOP: Partial<Record<string, number>> = { h1: 0, h2: 400, h3: 800 };
    /** The container shows 200 px of 1000 px of content, so it scrolls up to 800 px. */
    const CONTENT_HEIGHT = 1000;
    const VIEW_HEIGHT = 200;

    /**
     * Gives jsdom a layout for the scroll mapping: the container's size, and
     * headings at fixed content positions, seen through its current scroll.
     * Returns the function that takes it back.
     */
    function mockLayout(): () => void {
      const rect = vi
        .spyOn(Element.prototype, "getBoundingClientRect")
        .mockImplementation(function (this: Element) {
          const contentTop = HEADING_CONTENT_TOP[this.tagName.toLowerCase()];
          const scroller = this.closest<HTMLElement>(".scrollbar-auto-hide");
          const top = contentTop !== undefined && scroller ? contentTop - scroller.scrollTop : 0;
          return new DOMRect(0, top, 0, 0);
        });
      Object.defineProperty(HTMLElement.prototype, "scrollHeight", { configurable: true, get: () => CONTENT_HEIGHT });
      Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, get: () => VIEW_HEIGHT });
      return () => {
        rect.mockRestore();
        delete (HTMLElement.prototype as { scrollHeight?: number }).scrollHeight;
        delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight;
      };
    }

    /** A scroll of the source, as its code view reports it. */
    function scrollSource(topLine: number, totalLines: number): void {
      notifyCodeScroll(SOURCE_ID, topLine, totalLines);
    }

    function scroller(): HTMLElement {
      return container.querySelector<HTMLElement>(".scrollbar-auto-hide")!;
    }

    function scrollButton(): HTMLButtonElement {
      return container.querySelector<HTMLButtonElement>(`button[aria-label="${SCROLL_LABEL}"]`)!;
    }

    let restoreLayout: (() => void) | null = null;

    beforeEach(() => {
      restoreLayout = mockLayout();
    });

    afterEach(() => {
      restoreLayout?.();
      restoreLayout = null;
    });

    // Spec: with the setting on, a scroll of the source moves the container to the heading the source shows.
    it("moves the preview when the source scrolls, with the setting on", () => {
      setTabs([sourceTab(SOURCE_WITH_HEADINGS), previewTab()]);
      mount();
      settle();
      scrollSource(10, 40);
      expect(scroller().scrollTop).toBe(400);
      // Between two headings the position is interpolated: line 15 is halfway from 10 (400 px) to 20 (800 px).
      scrollSource(15, 40);
      expect(scroller().scrollTop).toBe(600);
    });

    // Spec: with the setting off, there is no listener and the scroll position does not change.
    it("does not move the preview when the setting is off", () => {
      useAppStore.getState().setMarkdownPreviewScrollSync(false);
      setTabs([sourceTab(SOURCE_WITH_HEADINGS), previewTab()]);
      mount();
      settle();
      scrollSource(10, 40);
      expect(scroller().scrollTop).toBe(0);
    });

    // Spec: switching the setting off while shown stops the following at once.
    it("stops following when the setting is switched off while shown", () => {
      setTabs([sourceTab(SOURCE_WITH_HEADINGS), previewTab()]);
      mount();
      settle();
      scrollSource(10, 40);
      expect(scroller().scrollTop).toBe(400);
      act(() => {
        useAppStore.getState().setMarkdownPreviewScrollSync(false);
      });
      scrollSource(20, 40);
      expect(scroller().scrollTop).toBe(400);
    });

    // Spec: after each rendering the last source position is applied again, so the preview does not jump to the top while typing.
    it("returns to the last source position after the text is rendered again", () => {
      setTabs([sourceTab(SOURCE_WITH_HEADINGS), previewTab()]);
      mount();
      settle();
      scrollSource(10, 40);
      expect(scroller().scrollTop).toBe(400);
      scroller().scrollTop = 0;
      notify(`${SOURCE_WITH_HEADINGS}\n\nRiga nuova`);
      settle();
      expect(scroller().scrollTop).toBe(400);
    });

    // Spec: the toggle has aria-pressed = the setting, and a click flips the setting.
    it("shows a toggle whose aria-pressed follows the setting, and flips it on click", () => {
      mount();
      settle();
      expect(scrollButton().getAttribute("aria-pressed")).toBe("true");
      act(() => {
        scrollButton().click();
      });
      expect(useAppStore.getState().settings.markdownPreviewScrollSync).toBe(false);
      expect(scrollButton().getAttribute("aria-pressed")).toBe("false");
      act(() => {
        scrollButton().click();
      });
      expect(useAppStore.getState().settings.markdownPreviewScrollSync).toBe(true);
      expect(scrollButton().getAttribute("aria-pressed")).toBe("true");
    });
  });
});
