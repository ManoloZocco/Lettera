/**
 * Tab characters in the rich-text document.
 *
 * HTML turns a tab into a space wherever white space is collapsed, and both
 * ProseMirror's parser and turndown follow that rule, so a tab typed in a
 * paragraph would be gone the next time the document is opened, or as soon as
 * the editor reloads its own HTML. Two things keep it:
 *
 * - a paragraph or heading holding a tab is marked `white-space: pre-wrap`,
 *   and the editor parses such a block keeping its white space (TabKey.ts).
 *   The editor writes the style itself; Markdown loads add it here.
 * - before turndown runs, tabs become placeholders it doesn't touch, and are
 *   put back afterwards: as they are between two words, as `&#9;` where
 *   Markdown would read them as indentation (an indented code block at the
 *   start of a line), drop them (at the end of a line) or turn them into
 *   spaces (marked does, in list items).
 */

/** The style that makes ProseMirror keep the tabs of a block it parses. */
export const TAB_PRESERVING_STYLE = "white-space: pre-wrap";

/** A tab in running text. U+FDD0 and U+FDD1 are noncharacters: no document holds them. */
const TEXT_TAB = "\uFDD0";
/** A tab in inline code, where `&#9;` would be shown as it is. */
const CODE_TAB = "\uFDD1";
/** A tab in a list item, where marked turns a written tab into spaces. */
const LIST_TAB = "\uFDD2";

const MAY_HOLD_TAB = /\t|&#0*9;|&#x0*9;|&Tab;/i;

/** The blocks that are marked: what the editor reads as a paragraph or a heading. */
const MARKED_BLOCKS = new Set(["P", "H1", "H2", "H3", "H4", "H5", "H6"]);

/**
 * Elements that may hold their text without a paragraph (a tight list item, a
 * table cell, a task's text): the editor wraps it in one, which is done here
 * first so that the paragraph can be marked.
 */
function wrapsBareText(element: Element): boolean {
  return (
    element.tagName === "LI" ||
    element.tagName === "TD" ||
    element.tagName === "TH" ||
    (element.tagName === "DIV" && element.parentElement?.matches('li[data-type="taskItem"]') === true)
  );
}

const BLOCKS = new Set([
  ...MARKED_BLOCKS, "LI", "TD", "TH", "DIV", "BLOCKQUOTE", "DD", "DT", "FIGCAPTION",
  "UL", "OL", "TABLE", "THEAD", "TBODY", "TR", "PRE", "HR", "FIGURE", "IMG", "SECTION",
]);

function insidePre(node: Node): boolean {
  return node.parentElement?.closest("pre") != null;
}

function textNodes(root: Node): Text[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) nodes.push(node as Text);
  return nodes;
}

function isBlock(node: Node | null): boolean {
  return node == null || (node.nodeType === Node.ELEMENT_NODE && BLOCKS.has((node as Element).tagName));
}

/** Moves the run of inline nodes around `child` into a new paragraph. */
function wrapInParagraph(child: Node): HTMLElement {
  let first = child;
  while (first.previousSibling && !isBlock(first.previousSibling)) first = first.previousSibling;
  let last = child;
  while (last.nextSibling && !isBlock(last.nextSibling)) last = last.nextSibling;
  const paragraph = document.createElement("p");
  first.parentNode!.insertBefore(paragraph, first);
  for (let node: Node | null = first; node; ) {
    const next: Node | null = node.nextSibling;
    paragraph.appendChild(node);
    node = node === last ? null : next;
  }
  return paragraph;
}

/** The paragraph or heading to mark for a text node with a tab, if there is one. */
function blockToMark(text: Text): HTMLElement | null {
  let child: Node = text;
  for (let element = text.parentElement; element; element = element.parentElement) {
    if (MARKED_BLOCKS.has(element.tagName)) return element;
    if (wrapsBareText(element)) return wrapInParagraph(child);
    if (BLOCKS.has(element.tagName)) return null;
    child = element;
  }
  return null;
}

function parse(html: string): HTMLTemplateElement {
  const template = document.createElement("template");
  template.innerHTML = html;
  return template;
}

/**
 * Marks every block of loaded HTML that holds a tab, so the editor keeps it.
 *
 * Inside such a block ProseMirror would read a line break as a hard break,
 * where Markdown means a space (a soft break), so line breaks become spaces,
 * as they would have; the ones next to a nested block go, as they would have.
 */
export function keepTabsInHtml(html: string): string {
  if (!MAY_HOLD_TAB.test(html)) return html;
  const template = parse(html);
  const blocks = new Set<HTMLElement>();
  for (const text of textNodes(template.content)) {
    if (!text.data.includes("\t") || insidePre(text)) continue;
    const block = blockToMark(text);
    if (block) blocks.add(block);
  }
  if (blocks.size === 0) return html;
  for (const block of blocks) {
    block.style.whiteSpace = "pre-wrap";
    for (const text of textNodes(block)) {
      if (!/[\r\n]/.test(text.data) || insidePre(text)) continue;
      let value = text.data;
      if (isBlock(text.previousSibling)) value = value.replace(/^(?:\r?\n|\r)+/, "");
      if (isBlock(text.nextSibling)) value = value.replace(/(?:\r?\n|\r)+$/, "");
      value = value.replace(/\r?\n|\r/g, " ");
      if (value) text.data = value;
      else text.remove();
    }
  }
  return template.innerHTML;
}

/** Turns the tabs of the editor's HTML into placeholders turndown leaves alone. */
export function protectTabs(html: string): string {
  if (!MAY_HOLD_TAB.test(html)) return html;
  const template = parse(html);
  let changed = false;
  for (const text of textNodes(template.content)) {
    if (!text.data.includes("\t") || insidePre(text)) continue;
    const placeholder = text.parentElement?.closest("code")
      ? CODE_TAB
      : text.parentElement?.closest("li")
        ? LIST_TAB
        : TEXT_TAB;
    text.data = text.data.replace(/\t/g, placeholder);
    changed = true;
  }
  return changed ? template.innerHTML : html;
}

/** Puts back the tabs `protectTabs` set aside, in a form Markdown keeps. */
export function restoreTabs(markdown: string): string {
  if (!/[\uFDD0-\uFDD2]/.test(markdown)) return markdown;
  return markdown
    .replace(/\uFDD0+/g, (run: string, offset: number, all: string) => {
      const before = all[offset - 1];
      const after = all[offset + run.length];
      const betweenWords = before !== undefined && /\S/.test(before) && after !== undefined && /\S/.test(after);
      return (betweenWords ? "\t" : "&#9;").repeat(run.length);
    })
    .replace(/\uFDD1/g, "\t")
    .replace(/\uFDD2/g, "&#9;");
}
