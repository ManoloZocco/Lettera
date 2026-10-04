import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import type { Editor } from "@tiptap/react";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import type { SpellcheckLanguage } from "@/stores/app-store";
import { useAppStore } from "@/stores/app-store";
import { cn } from "@/lib/utils";
import {
  lookupSynonyms,
  matchCase,
  THESAURUS_LANGUAGES,
  type SynonymItem,
  type ThesaurusLanguage,
  type ThesaurusResult,
  type ThesaurusTarget,
} from "@/lib/thesaurus";

const WIDTH = 340;
const MARGIN = 16;
/** Below the word unless there is less room than this and more above. */
const MIN_ROOM_BELOW = 280;

type LookupState =
  | { status: "unsupported" }
  | { status: "loading" }
  | { status: "ready"; result: ThesaurusResult }
  | { status: "error" };

/** One choosable synonym, in the order the list shows them. */
interface Row {
  id: string;
  /** Which meaning it belongs to, for PageUp/PageDown. */
  group: string;
  item: SynonymItem;
  /** What choosing it inserts, capitals restored. */
  text: string;
}

export interface ThesaurusChoice {
  item: SynonymItem;
  text: string;
}

interface ThesaurusPopoverProps {
  editor: Editor;
  target: ThesaurusTarget;
  /** The document's thesaurus language, or null when it has none. */
  language: ThesaurusLanguage | null;
  /** The language the spell checker has for the document, named when unsupported. */
  documentLanguage: SpellcheckLanguage;
  onChoose: (choice: ThesaurusChoice) => void;
  /** `refocus` is false when the user clicked elsewhere, which already placed the cursor. */
  onClose: (refocus: boolean) => void;
}

/**
 * The synonyms of the word under the cursor, by meaning, next to the word.
 * A non-modal dialog: the arrows move through the synonyms (a listbox with
 * one group per meaning), Enter replaces the word, Escape closes, and Tab
 * reaches the language switch. Focus goes back to the editor either way.
 */
export function ThesaurusPopover({
  editor,
  target,
  language,
  documentLanguage,
  onChoose,
  onClose,
}: ThesaurusPopoverProps) {
  const { t, i18n } = useTranslation();
  const adapt = useAppStore((s) => s.settings.thesaurusAdaptForm);
  const [lang, setLang] = useState<ThesaurusLanguage | null>(language);
  const [state, setState] = useState<LookupState>(language ? { status: "loading" } : { status: "unsupported" });
  const [active, setActive] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const hintId = `${baseId}-hint`;

  // Where the word is on screen, measured once: the popover closes on scroll.
  const position = useMemo(() => {
    const start = editor.view.coordsAtPos(target.from);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const left = Math.min(Math.max(start.left - 12, MARGIN), Math.max(MARGIN, vw - WIDTH - MARGIN));
    const roomBelow = vh - start.bottom;
    const above = roomBelow < MIN_ROOM_BELOW && start.top > roomBelow;
    return {
      above,
      style: above
        ? { left, bottom: vh - start.top + 6, maxHeight: Math.min(400, start.top - 6 - MARGIN) }
        : { left, top: start.bottom + 6, maxHeight: Math.min(400, roomBelow - 6 - MARGIN) },
    };
  }, [editor, target]);

  useEffect(() => {
    if (!lang) {
      setState({ status: "unsupported" });
      return;
    }
    let cancelled = false;
    setState({ status: "loading" });
    setActive(0);
    lookupSynonyms(target.text, lang, target.before, adapt)
      .then((result) => !cancelled && setState({ status: "ready", result }))
      .catch((err) => {
        console.warn("Thesaurus lookup failed:", err);
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [lang, target, adapt]);

  const result = state.status === "ready" ? state.result : null;
  const rows = useMemo<Row[]>(() => {
    if (!result || !lang) return [];
    return result.entries.flatMap((entry, e) =>
      entry.groups.flatMap((group, g) =>
        group.items.map((item, i) => ({
          id: `${baseId}-${e}-${g}-${i}`,
          group: `${e}-${g}`,
          item,
          text: matchCase(target.text, item.insert, lang),
        })),
      ),
    );
  }, [result, lang, target, baseId]);

  // The list takes the focus once it has something to choose; until then the
  // panel itself holds it, so Escape and Tab work while it loads.
  useEffect(() => {
    if (rows.length > 0) listRef.current?.focus({ preventScroll: true });
    else panelRef.current?.focus({ preventScroll: true });
  }, [rows.length, state.status]);

  useEffect(() => {
    const row = rows[active];
    if (row) document.getElementById(row.id)?.scrollIntoView?.({ block: "nearest" });
  }, [active, rows]);

  // A click elsewhere, a scroll of the page or a resize leaves the word
  // behind: the popover goes with it.
  useEffect(() => {
    const outside = (e: Event) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) onClose(false);
    };
    const resize = () => onClose(false);
    document.addEventListener("mousedown", outside, true);
    document.addEventListener("scroll", outside, true);
    window.addEventListener("resize", resize);
    return () => {
      document.removeEventListener("mousedown", outside, true);
      document.removeEventListener("scroll", outside, true);
      window.removeEventListener("resize", resize);
    };
  }, [onClose]);

  const choose = useCallback(
    (index: number) => {
      const row = rows[index];
      if (row) onChoose({ item: row.item, text: row.text });
    },
    [rows, onChoose],
  );

  /** The first row of the group after (or before) the active one. */
  const jumpGroup = (direction: 1 | -1) => {
    const groupOf = (i: number) => rows[i]?.group;
    const current = groupOf(active);
    let i = active;
    while (i >= 0 && i < rows.length && groupOf(i) === current) i += direction;
    if (direction === -1 && i >= 0) {
      const previous = groupOf(i);
      while (i > 0 && groupOf(i - 1) === previous) i--;
    }
    setActive(Math.min(Math.max(i, 0), rows.length - 1));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose(true);
      return;
    }
    if (e.key === "Tab") {
      // Keep the keyboard inside until the popover is closed.
      const focusable = panelRef.current?.querySelectorAll<HTMLElement>("button, [tabindex='0']");
      if (!focusable || focusable.length === 0) return;
      const list = [...focusable];
      const at = list.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      list[(at + (e.shiftKey ? -1 : 1) + list.length) % list.length]!.focus();
      return;
    }
    if (e.target !== listRef.current || rows.length === 0) return;
    const last = rows.length - 1;
    const keys: Record<string, () => void> = {
      ArrowDown: () => setActive((i) => Math.min(i + 1, last)),
      ArrowUp: () => setActive((i) => Math.max(i - 1, 0)),
      Home: () => setActive(0),
      End: () => setActive(last),
      PageDown: () => jumpGroup(1),
      PageUp: () => jumpGroup(-1),
      Enter: () => choose(active),
    };
    const action = keys[e.key];
    if (action) {
      e.preventDefault();
      action();
    }
  };

  const languageName = (code: SpellcheckLanguage) => {
    const name = t(`statusBar.spellcheck.${code}`);
    // "il documento sembra in francese": Italian writes language names in lower case.
    return i18n.language.startsWith("it") ? name.toLocaleLowerCase("it") : name;
  };

  const anyAdapted = rows.some((r) => r.item.form === "adapted");
  const anyBase = rows.some((r) => r.item.form === "base");
  const single = result?.entries.length === 1 ? result.entries[0] : null;
  const lemmaNote =
    single && single.lemma !== target.text.toLocaleLowerCase(lang ?? undefined) ? t("thesaurus.lemma", { lemma: single.lemma }) : null;

  const announcement = (() => {
    switch (state.status) {
      case "loading":
        return t("thesaurus.loading");
      case "error":
        return t("thesaurus.error");
      case "unsupported":
        return t("thesaurus.unsupported", { language: languageName(documentLanguage) });
      case "ready":
        return rows.length === 0
          ? t("thesaurus.empty", { word: target.text })
          : t("thesaurus.results", { count: rows.length });
    }
  })();

  const posLabel = (pos: string) =>
    ({
      n: t("thesaurus.pos.n"),
      v: t("thesaurus.pos.v"),
      a: t("thesaurus.pos.a"),
      r: t("thesaurus.pos.r"),
    })[pos] ?? null;

  let rowIndex = 0;

  return (
    <motion.div
      ref={panelRef}
      role="dialog"
      aria-labelledby={titleId}
      aria-describedby={hintId}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      initial={{ opacity: 0, y: position.above ? 4 : -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.12 }}
      style={{ ...position.style, width: `min(${WIDTH}px, calc(100vw - ${2 * MARGIN}px))` }}
      className="fixed z-(--z-popover) flex flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-xl outline-hidden"
    >
      <div className="flex items-start gap-3 border-b border-border px-3 pt-3 pb-2">
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-sm font-medium break-words text-foreground">
            {t("thesaurus.title", { word: target.text })}
          </h2>
          {lemmaNote && <p className="text-caption text-muted-foreground">{lemmaNote}</p>}
        </div>
        <SegmentedControl
          label={t("thesaurus.language")}
          options={THESAURUS_LANGUAGES.map((l) => ({
            value: l,
            label: l === "it" ? t("statusBar.spellcheck.it") : t("statusBar.spellcheck.en"),
          }))}
          value={lang ?? ("" as ThesaurusLanguage)}
          onChange={(l) => setLang(l)}
        />
      </div>

      <div role="status" className="sr-only">
        {announcement}
      </div>

      {state.status !== "ready" || rows.length === 0 ? (
        <div className="px-4 py-6 text-center text-xs text-muted-foreground">
          <p>{announcement}</p>
          {state.status === "ready" && <p className="mt-1">{t("thesaurus.emptyHint")}</p>}
        </div>
      ) : (
        <div
          ref={listRef}
          role="listbox"
          tabIndex={0}
          aria-labelledby={titleId}
          aria-activedescendant={rows[active]?.id}
          // The ringed option is the focus indicator of the list (aria-activedescendant).
          className="min-h-0 flex-1 overflow-y-auto py-1 outline-hidden"
        >
          {result!.entries.map((entry, e) =>
            entry.groups.map((group, g) => {
              const groupId = `${baseId}-group-${e}-${g}`;
              const showLemma = !single && g === 0;
              const pos = posLabel(group.pos);
              return (
                <div key={groupId} role="group" aria-labelledby={groupId} className="pb-1">
                  <div id={groupId} className="px-3 pt-2 pb-0.5 text-caption text-muted-foreground">
                    {showLemma && <span className="mr-1.5 font-semibold text-foreground">{entry.lemma}</span>}
                    {pos && <span className="font-medium">{pos}</span>}
                    {pos && group.labels.length > 0 && <span aria-hidden="true"> · </span>}
                    {group.labels.length > 0 && <span className="italic">{group.labels.join(", ")}</span>}
                  </div>
                  {group.items.map((item) => {
                    const i = rowIndex++;
                    const row = rows[i]!;
                    const selected = i === active;
                    return (
                      // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- options are chosen from the listbox with the arrows and Enter
                      <div
                        key={row.id}
                        id={row.id}
                        role="option"
                        aria-selected={selected}
                        onMouseDown={(ev) => ev.preventDefault()}
                        onMouseMove={() => i !== active && setActive(i)}
                        onClick={() => choose(i)}
                        className={cn(
                          "mx-1 flex cursor-pointer items-baseline gap-2 rounded-md px-2 py-1 text-sm",
                          // The ring, not only the tint, marks the current one.
                          selected ? "bg-primary/10 text-foreground ring-1 ring-inset ring-primary" : "text-foreground hover:bg-foreground/5",
                        )}
                      >
                        <span className="min-w-0 truncate">{row.text}</span>
                        {item.insert !== item.word && (
                          <span className="truncate text-caption text-muted-foreground">{item.word}</span>
                        )}
                        <span className="ml-auto flex shrink-0 gap-1">
                          {item.broader && <Badge>{t("thesaurus.badge.broader")}</Badge>}
                          {item.form === "base" && <Badge>{t("thesaurus.badge.base")}</Badge>}
                          {item.genderDiffers && <Badge>{t("thesaurus.badge.gender")}</Badge>}
                        </span>
                      </div>
                    );
                  })}
                </div>
              );
            }),
          )}
        </div>
      )}

      <div id={hintId} className="space-y-0.5 border-t border-border px-3 py-2 text-caption text-muted-foreground">
        {anyAdapted && <p>{t("thesaurus.adaptedNote", { word: target.text })}</p>}
        {anyBase && <p>{t("thesaurus.baseNote")}</p>}
        <p>{t("thesaurus.hint")}</p>
      </div>
    </motion.div>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-sm border border-border px-1 text-caption leading-tight text-muted-foreground">
      {children}
    </span>
  );
}
