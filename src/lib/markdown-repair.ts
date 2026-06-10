export function detectEscapedMarkdown(content: string): boolean {
  const escaped = (content.match(/\\[#*[\]_`|~]/g) ?? []).length;
  return escaped >= 5;
}

/**
 * Best-effort repair of Markdown content that has been backslash-escaped
 * (e.g. Perplexity AI export: \# \*\* \[ ) and optionally collapsed onto
 * single lines. Returns the repaired string; never modifies the original file.
 */
export function repairMarkdown(content: string): string {
  // Step 1: Remove ALL backslashes before Markdown special chars in one pass.
  // Using a lookahead (not a capture) handles multi-level escaping like \\\\\\\]
  // because every \ that precedes another special char is removed simultaneously.
  let r = content.replace(/\\(?=[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~])/g, "");

  // Step 2: Reconstruct block structure (heuristic)

  // Horizontal rules: *** surrounded by single spaces → ---
  r = r.replace(/ \*{3} /g, "\n\n---\n\n");

  // Headings: preceded by non-newline content
  r = r.replace(/([^\n]) +(#{1,6} )/g, "$1\n\n$2");

  // Table row boundaries: the collapsed form of row-end + row-start is "| |"
  // (pipe, space, pipe with no content between). This is safe: cell separators
  // always have content on at least one side.
  r = r.replace(/\| \|/g, "|\n|");

  // Footnote definitions: [^n]: each on its own line
  r = r.replace(/([^\n]) +(\[\^)/g, "$1\n$2");

  // Step 3: Normalize blank lines
  r = r.replace(/\n{3,}/g, "\n\n");

  return r.trim();
}
