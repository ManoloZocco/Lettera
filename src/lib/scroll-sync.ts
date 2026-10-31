/** A Markdown ATX heading: up to 3 spaces, 1-6 `#`, then a space, a tab or the end of the line. */
const ATX_HEADING = /^ {0,3}#{1,6}(?:[ \t]|$)/;
/** Opening fence of a code block: up to 3 spaces, then at least three backticks or tildes. */
const FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})/;
/** Closing fence candidate: same shape as an opening fence, with nothing but blanks after it. */
const FENCE_CLOSE = /^ {0,3}(`{3,}|~{3,})[ \t]*$/;
/** Setext underline: a run of `=` or of `-`, up to 3 leading spaces, trailing blanks allowed. */
const SETEXT_UNDERLINE = /^ {0,3}(?:=+|-+)[ \t]*$/;
const BLOCKQUOTE = /^ {0,3}>/;
const LIST_ITEM = /^ {0,3}(?:[-+*]|\d{1,9}[.)])(?:[ \t]|$)/;
const THEMATIC_BREAK = /^ {0,3}(?:(?:-[ \t]*){3,}|(?:\*[ \t]*){3,}|(?:_[ \t]*){3,})$/;

/** Whether a line can be the text line of a Setext heading. */
function isSetextText(line: string): boolean {
  return (
    line.trim() !== "" &&
    !ATX_HEADING.test(line) &&
    !FENCE_OPEN.test(line) &&
    !BLOCKQUOTE.test(line) &&
    !LIST_ITEM.test(line) &&
    !THEMATIC_BREAK.test(line)
  );
}

/**
 * Index of the first line after a YAML frontmatter block, or 0 when the
 * document has none (no `---` on the first line, or no closing `---`/`...`).
 */
function frontmatterEnd(lines: string[]): number {
  if (lines[0] !== "---") return 0;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i] === "---" || lines[i] === "...") return i + 1;
  }
  return 0;
}

/** 1-based line numbers of the Markdown headings in `markdown`, in document order. */
export function headingLines(markdown: string): number[] {
  const lines = markdown.split("\n").map((line) => (line.endsWith("\r") ? line.slice(0, -1) : line));
  const result: number[] = [];
  let fence: { char: string; length: number } | null = null;
  // Index of the previous line when it is a paragraph line a Setext underline could follow, else -1.
  let paragraph = -1;

  for (let i = frontmatterEnd(lines); i < lines.length; i++) {
    const line = lines[i] ?? "";

    if (fence) {
      const closeRun = FENCE_CLOSE.exec(line)?.[1];
      if (closeRun && closeRun.charAt(0) === fence.char && closeRun.length >= fence.length) fence = null;
      continue;
    }

    const openRun = FENCE_OPEN.exec(line)?.[1];
    if (openRun) {
      fence = { char: openRun.charAt(0), length: openRun.length };
      paragraph = -1;
      continue;
    }

    if (ATX_HEADING.test(line)) {
      result.push(i + 1);
      paragraph = -1;
      continue;
    }

    if (paragraph >= 0 && paragraph === i - 1 && SETEXT_UNDERLINE.test(line)) {
      result.push(paragraph + 1);
      paragraph = -1;
      continue;
    }

    paragraph = isSetextText(line) ? i : -1;
  }

  return result;
}

export interface ScrollAnchor { line: number; top: number }

/**
 * Where the preview should scroll so that it shows what the source shows at `line`
 * (the first visible source line, 1-based).
 */
export function previewScrollTop(
  line: number,
  totalLines: number,
  anchors: ScrollAnchor[],
  scrollHeight: number,
  clientHeight: number,
): number {
  const max = Math.max(0, scrollHeight - clientHeight);
  const total = totalLines < 1 ? 1 : totalLines;

  // Points (line, top) with strictly increasing line and non-decreasing top.
  const points: ScrollAnchor[] = [{ line: 1, top: 0 }];
  const sorted = [...anchors].sort((a, b) => a.line - b.line);
  for (const anchor of sorted) {
    // `points` never empties: it starts with one point and only grows.
    const previous = points[points.length - 1]!;
    const valid =
      Number.isFinite(anchor.line) &&
      Number.isFinite(anchor.top) &&
      anchor.line >= 1 &&
      anchor.line <= total &&
      anchor.line > previous.line &&
      anchor.top >= previous.top;
    if (valid) points.push({ line: anchor.line, top: anchor.top });
  }
  const last = points[points.length - 1]!;
  if (total > last.line) points.push({ line: total, top: max });

  const wanted = Math.min(total, Math.max(1, line));
  let top: number;
  const exact = points.find((p) => p.line === wanted);
  if (exact) {
    top = exact.top;
  } else {
    // The last point sits at `total`, which is at least `wanted`, so the walk stops inside `points`.
    let k = 0;
    while (points[k + 1]!.line < wanted) k++;
    const a = points[k]!;
    const b = points[k + 1]!;
    top = a.top + ((wanted - a.line) / (b.line - a.line)) * (b.top - a.top);
  }

  return Math.min(max, Math.max(0, top));
}
