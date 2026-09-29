import { Lexer, type Token } from "marked";

/**
 * Regions whose contents must never be rewritten: fenced code, inline code and
 * math. They legitimately contain backslashes (`\d`, `\\`, `\begin{}`) and `#`
 * characters that the block-reconstruction heuristics below would destroy.
 *
 * Inline math is only protected when it actually contains a backslash —
 * otherwise `$5 and $10` in prose would be mistaken for a math span.
 */
const PROTECTED_REGION =
  /```[\s\S]*?```|~~~[\s\S]*?~~~|\$\$[\s\S]*?\$\$|`[^`\n]*`|\$[^$\n]*\\[^$\n]*\$/g;

/** Applies `transform` to every part of `content` outside a protected region. */
function mapUnprotected(content: string, transform: (chunk: string) => string): string {
  let out = "";
  let last = 0;
  for (const match of content.matchAll(PROTECTED_REGION)) {
    out += transform(content.slice(last, match.index));
    out += match[0];
    last = match.index + match[0].length;
  }
  return out + transform(content.slice(last));
}

/** Token types that carry Markdown structure, as opposed to plain text. */
const STRUCTURAL_TOKENS = new Set([
  "heading",
  "strong",
  "em",
  "del",
  "link",
  "image",
  "table",
  "list",
  "blockquote",
  "hr",
  "code",
  "codespan",
]);

function countStructure(tokens: readonly Token[]): number {
  let count = 0;
  for (const token of tokens) {
    if (STRUCTURAL_TOKENS.has(token.type)) count++;
    const nested = token as Token & {
      tokens?: Token[];
      items?: Token[];
      header?: { tokens: Token[] }[];
      rows?: { tokens: Token[] }[][];
    };
    if (nested.tokens) count += countStructure(nested.tokens);
    if (nested.items) count += countStructure(nested.items);
    for (const cell of nested.header ?? []) count += countStructure(cell.tokens);
    for (const row of nested.rows ?? []) {
      for (const cell of row) count += countStructure(cell.tokens);
    }
  }
  return count;
}

/**
 * True when `content` looks like a Markdown export whose syntax has been
 * escaped away (e.g. Perplexity: `\#\# Titolo \*\*bold\*\*`), so that it would
 * display as literal punctuation.
 *
 * Counting backslashes alone is not enough: a perfectly healthy file is full of
 * them, because any CommonMark writer (Lettera's own save path included) must
 * escape literal `[`, `]`, `_` and `*` in prose. A translation with a few
 * `[N.d.T.]` or `[sic]` would trip a raw threshold. What sets a broken export
 * apart is that removing the escapes brings back real structure (headings,
 * emphasis, tables, links), whereas unescaping `\[1968\]` still yields
 * plain text. So the backslash count is only a cheap pre-filter; the verdict
 * comes from comparing the parsed structure before and after the repair.
 */
export function detectEscapedMarkdown(content: string): boolean {
  // Escapes inside code or math are legitimate, so they must not count towards
  // the threshold — a LaTeX-heavy document is not a broken export.
  const prose = content.replace(PROTECTED_REGION, "");
  const escaped = (prose.match(/\\[#*[\]_`|~]/g) ?? []).length;
  if (escaped < 5) return false;

  const before = countStructure(Lexer.lex(content, { gfm: true }));
  const after = countStructure(Lexer.lex(repairMarkdown(content), { gfm: true }));
  return after - before >= 2;
}

/** A `---`, `:--` or `--:` cell from a table delimiter row. */
const DELIMITER_CELL = /^\s*:?-+:?\s*$/;

/**
 * Rebuilds a table that has been collapsed onto one line.
 *
 * Splitting on `| |` is ambiguous: that sequence is produced both by a row
 * boundary and by an empty cell. The column count resolves it — it is the
 * length of the longest run of delimiter cells (`| --- | --- |`), after which
 * the token stream must read as `n cells, boundary, n cells, boundary, …`.
 * When the arithmetic does not work out the line is left untouched rather than
 * mangled.
 */
function rebuildCollapsedTable(line: string): string {
  const first = line.indexOf("|");
  const last = line.lastIndexOf("|");
  if (first === -1 || last <= first) return line;

  const prefix = line.slice(0, first);
  const table = line.slice(first, last + 1);
  const suffix = line.slice(last + 1);
  const tokens = table.slice(1, -1).split("|");

  let columns = 0;
  let run = 0;
  for (const token of tokens) {
    run = DELIMITER_CELL.test(token) ? run + 1 : 0;
    if (run > columns) columns = run;
  }
  if (columns === 0) return line;

  // total = rows * columns + (rows - 1)
  if ((tokens.length + 1) % (columns + 1) !== 0) return line;
  const rows = (tokens.length + 1) / (columns + 1);
  if (rows < 1) return line;

  const rebuilt: string[] = [];
  for (let r = 0; r < rows; r++) {
    const start = r * (columns + 1);
    if (r > 0 && tokens[start - 1]?.trim() !== "") return line;
    rebuilt.push(`|${tokens.slice(start, start + columns).join("|")}|`);
  }

  const lead = prefix.trim() === "" ? prefix : `${prefix.trimEnd()}\n\n`;
  return lead + rebuilt.join("\n") + suffix;
}

/**
 * Best-effort repair of Markdown content that has been backslash-escaped
 * (e.g. Perplexity AI export: \# \*\* \[ ) and optionally collapsed onto
 * single lines. Returns the repaired string; never modifies the original file.
 */
export function repairMarkdown(content: string): string {
  const repaired = mapUnprotected(content, (chunk) => {
    // Step 1: Remove ALL backslashes before Markdown special chars in one pass.
    // Using a lookahead (not a capture) handles multi-level escaping like \\\\\\\]
    // because every \ that precedes another special char is removed simultaneously.
    let r = chunk.replace(/\\(?=[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~])/g, "");

    // Step 2: Reconstruct block structure (heuristic)

    // Horizontal rules: *** surrounded by single spaces → ---
    r = r.replace(/ \*{3} /g, "\n\n---\n\n");

    // Headings: preceded by non-newline content
    r = r.replace(/([^\n]) +(#{1,6} )/g, "$1\n\n$2");

    // Footnote definitions ([^1]: …) each on their own line. The trailing colon
    // is what separates a definition from an inline reference, which must stay
    // where it is.
    r = r.replace(/([^\n]) +(\[\^[^\]\s]+\]:)/g, "$1\n$2");

    // Tables collapsed onto a single line
    r = r.split("\n").map(rebuildCollapsedTable).join("\n");

    // Step 3: Normalize blank lines
    return r.replace(/\n{3,}/g, "\n\n");
  });

  return repaired.trim();
}
