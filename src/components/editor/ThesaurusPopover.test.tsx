import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { Editor } from "@tiptap/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axeViolations } from "@/test/axe";
import type { ThesaurusResult, ThesaurusTarget } from "@/lib/thesaurus";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    // The key, with the values it was given, so the tests can see both.
    t: (key: string, values?: Record<string, unknown>) =>
      values && typeof values === "object" ? `${key}(${Object.values(values).join(",")})` : key,
    i18n: { language: "it" },
  }),
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

import { invoke } from "@tauri-apps/api/core";
import { ThesaurusPopover } from "./ThesaurusPopover";

const RESULT: ThesaurusResult = {
  lang: "it",
  entries: [
    {
      lemma: "casa",
      groups: [
        {
          pos: "n",
          labels: ["abitazione"],
          items: [
            { word: "abitazione", insert: "abitazioni", form: "adapted", broader: false, genderDiffers: false },
            { word: "edificio", insert: "edifici", form: "adapted", broader: false, genderDiffers: true },
          ],
        },
        {
          pos: "n",
          labels: ["fig"],
          items: [{ word: "focolare domestico", insert: "focolare domestico", form: "base", broader: false, genderDiffers: false }],
        },
      ],
    },
  ],
};

const TARGET: ThesaurusTarget = { from: 5, to: 9, text: "Case", before: "le" };

const editor = {
  view: { coordsAtPos: () => ({ left: 100, right: 140, top: 100, bottom: 120 }) },
} as unknown as Editor;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

async function render(props: Partial<React.ComponentProps<typeof ThesaurusPopover>> = {}) {
  const onChoose = vi.fn();
  const onClose = vi.fn();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root!.render(
      <ThesaurusPopover
        editor={editor}
        target={TARGET}
        language="it"
        documentLanguage="it"
        onChoose={onChoose}
        onClose={onClose}
        {...props}
      />,
    );
  });
  return { onChoose, onClose };
}

const listbox = () => document.querySelector<HTMLElement>("[role=listbox]")!;
const options = () => [...document.querySelectorAll<HTMLElement>("[role=option]")];
const activeText = () => document.getElementById(listbox().getAttribute("aria-activedescendant")!)!.textContent;

async function press(key: string) {
  await act(async () => {
    listbox().dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  });
}

beforeEach(() => {
  vi.mocked(invoke).mockReset();
  vi.mocked(invoke).mockResolvedValue(RESULT);
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = null;
});

describe("ThesaurusPopover", () => {
  it("lists the synonyms by meaning, in the word's capitals, with the list focused", async () => {
    await render();
    expect(invoke).toHaveBeenCalledWith("thesaurus_lookup", { word: "Case", lang: "it", before: "le", adapt: true });
    const groups = [...listbox().querySelectorAll("[role=group]")];
    expect(groups).toHaveLength(2);
    expect(document.getElementById(groups[0]!.getAttribute("aria-labelledby")!)!.textContent).toContain("thesaurus.pos.n");
    expect(options().map((o) => o.textContent)).toEqual([
      "Abitazioniabitazione",
      "Edificiedificiothesaurus.badge.gender",
      "Focolare domesticothesaurus.badge.base",
    ]);
    expect(document.activeElement).toBe(listbox());
    expect(options()[0]!.getAttribute("aria-selected")).toBe("true");
    expect(document.querySelector("[role=dialog] [role=status]")!.textContent).toBe("thesaurus.results(3)");
  });

  it("moves with the arrows and jumps between meanings", async () => {
    await render();
    await press("ArrowDown");
    expect(activeText()).toContain("Edifici");
    await press("ArrowDown");
    await press("ArrowDown"); // stops at the last one
    expect(activeText()).toContain("Focolare");
    await press("Home");
    await press("PageDown");
    expect(activeText()).toContain("Focolare");
    await press("PageUp");
    expect(activeText()).toContain("Abitazioni");
    await press("End");
    expect(activeText()).toContain("Focolare");
  });

  it("chooses with Enter and closes with Escape", async () => {
    const { onChoose, onClose } = await render();
    await press("ArrowDown");
    await press("Enter");
    expect(onChoose).toHaveBeenCalledWith({ item: RESULT.entries[0]!.groups[0]!.items[1], text: "Edifici" });
    await press("Escape");
    expect(onClose).toHaveBeenCalledWith(true);
  });

  it("explains what the forms mean", async () => {
    await render();
    const hint = document.getElementById(document.querySelector("[role=dialog]")!.getAttribute("aria-describedby")!)!;
    expect(hint.textContent).toContain("thesaurus.adaptedNote(Case)");
    expect(hint.textContent).toContain("thesaurus.baseNote");
  });

  it("says when there is nothing, and suggests what to try", async () => {
    vi.mocked(invoke).mockResolvedValue({ lang: "it", entries: [] });
    await render();
    expect(document.querySelector("[role=listbox]")).toBeNull();
    expect(document.body.textContent).toContain("thesaurus.empty(Case)");
    expect(document.body.textContent).toContain("thesaurus.emptyHint");
  });

  it("names an unsupported language and lets the user pick one", async () => {
    await render({ language: null, documentLanguage: "fr" });
    expect(invoke).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain("thesaurus.unsupported(statusbar.spellcheck.fr)");
    const italian = [...document.querySelectorAll("button")].find((b) => b.textContent === "statusBar.spellcheck.it")!;
    expect(italian.getAttribute("aria-pressed")).toBe("false");
    await act(async () => italian.click());
    expect(invoke).toHaveBeenCalledWith("thesaurus_lookup", expect.objectContaining({ lang: "it" }));
    expect(options()).toHaveLength(3);
  });

  it("closes without taking the focus back on a click elsewhere", async () => {
    const { onClose } = await render();
    await act(async () => {
      document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledWith(false);
  });

  it("passes axe with results and without", async () => {
    await render();
    expect(await axeViolations(container!.ownerDocument.body)).toEqual([]);
    act(() => root?.unmount());
    container?.remove();
    await render({ language: null, documentLanguage: "de" });
    expect(await axeViolations(container!.ownerDocument.body)).toEqual([]);
  });
});
