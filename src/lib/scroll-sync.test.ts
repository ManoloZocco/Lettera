import { describe, it, expect } from "vitest";
import { headingLines, previewScrollTop } from "./scroll-sync";

describe("headingLines", () => {
  describe("ATX headings", () => {
    it("finds headings of every level, 1-based", () => {
      const md = ["# Uno", "## Due", "### Tre", "#### Quattro", "##### Cinque", "###### Sei", "testo"].join("\n");
      expect(headingLines(md)).toEqual([1, 2, 3, 4, 5, 6]);
    });

    it("accepts up to 3 leading spaces", () => {
      expect(headingLines("   # Titolo")).toEqual([1]);
      expect(headingLines("a\n\n  ## Titolo")).toEqual([3]);
    });

    it("rejects 4 leading spaces", () => {
      expect(headingLines("    # Titolo")).toEqual([]);
    });

    it("requires a space, a tab or the end of the line after the hashes", () => {
      expect(headingLines("#Titolo")).toEqual([]);
      expect(headingLines("#\tTitolo")).toEqual([1]);
      expect(headingLines("#")).toEqual([1]);
      expect(headingLines("##")).toEqual([1]);
    });

    it("rejects seven hashes", () => {
      expect(headingLines("####### x")).toEqual([]);
    });

    it("accepts an empty heading", () => {
      expect(headingLines("# ")).toEqual([1]);
    });

    it("is not a heading when the hashes are not at the start", () => {
      expect(headingLines("testo # non titolo")).toEqual([]);
    });
  });

  describe("Setext headings", () => {
    it("takes the number of the text line, not of the underline", () => {
      expect(headingLines("primo\n\nSecondo\n======")).toEqual([3]);
    });

    it("accepts = and - underlines", () => {
      expect(headingLines("Uno\n===")).toEqual([1]);
      expect(headingLines("Due\n---")).toEqual([1]);
      expect(headingLines("Tre\n=")).toEqual([1]);
    });

    it("accepts up to 3 leading spaces and trailing spaces on the underline", () => {
      expect(headingLines("Titolo\n   ===   ")).toEqual([1]);
      expect(headingLines("Titolo\n ---\t")).toEqual([1]);
    });

    it("rejects an underline with 4 leading spaces", () => {
      expect(headingLines("Titolo\n    ===")).toEqual([]);
    });

    it("rejects an underline mixing characters", () => {
      expect(headingLines("Titolo\n=-=")).toEqual([]);
    });

    it("treats --- after a blank line as a thematic break", () => {
      expect(headingLines("testo\n\n---")).toEqual([]);
    });

    it("treats --- after a thematic break as a thematic break", () => {
      expect(headingLines("***\n---")).toEqual([]);
    });

    it("only the line directly above the underline is the text", () => {
      expect(headingLines("primo\nsecondo\n===")).toEqual([2]);
    });

    it("does not use a list item as text", () => {
      expect(headingLines("- elemento\n---")).toEqual([]);
      expect(headingLines("1. elemento\n===")).toEqual([]);
    });

    it("does not use a blockquote as text", () => {
      expect(headingLines("> citazione\n---")).toEqual([]);
    });

    it("does not use an ATX heading as text", () => {
      expect(headingLines("# Titolo\n---")).toEqual([1]);
    });

    it("does not use a code fence line as text", () => {
      expect(headingLines("```\n---")).toEqual([]);
    });

    it("does not use a blank line as text", () => {
      expect(headingLines("   \n===")).toEqual([]);
    });

    it("does not treat a consumed underline as text for the next underline", () => {
      expect(headingLines("Titolo\n===\n---")).toEqual([1]);
    });
  });

  describe("frontmatter", () => {
    it("skips a --- block and keeps the file numbering", () => {
      const md = ["---", "title: x", "# non titolo", "---", "# Titolo"].join("\n");
      expect(headingLines(md)).toEqual([5]);
    });

    it("closes with ...", () => {
      const md = ["---", "title: x", "...", "# Titolo"].join("\n");
      expect(headingLines(md)).toEqual([4]);
    });

    it("skips Setext-looking lines inside the block", () => {
      const md = ["---", "chiave", "---", "Titolo", "======"].join("\n");
      expect(headingLines(md)).toEqual([4]);
    });

    it("is not frontmatter when --- is not on the first line", () => {
      // The --- under "testo" is a Setext underline, so it is a heading too.
      const md = ["testo", "---", "# Titolo"].join("\n");
      expect(headingLines(md)).toEqual([1, 3]);
    });

    it("is not frontmatter without a closing line", () => {
      const md = ["---", "# Titolo"].join("\n");
      expect(headingLines(md)).toEqual([2]);
    });

    it("needs the closing line to be exactly --- or ...", () => {
      const md = ["---", "# x", "----", "# Titolo"].join("\n");
      expect(headingLines(md)).toEqual([2, 4]);
    });
  });

  describe("fenced code blocks", () => {
    it("ignores headings in a backtick block", () => {
      expect(headingLines("```\n# non titolo\n```\n# Titolo")).toEqual([4]);
    });

    it("ignores headings in a tilde block", () => {
      expect(headingLines("~~~\n# non titolo\n~~~\n# Titolo")).toEqual([4]);
    });

    it("accepts a fence indented by up to 3 spaces", () => {
      expect(headingLines("   ```\n# non titolo\n   ```\n# Titolo")).toEqual([4]);
    });

    it("does not open a fence indented by 4 spaces", () => {
      expect(headingLines("    ```\n# Titolo\n    ```")).toEqual([2]);
    });

    it("closes only with the same character", () => {
      expect(headingLines("```\n# x\n~~~\n# y\n```\n# Titolo")).toEqual([6]);
    });

    it("closes only with a fence at least as long as the opening", () => {
      expect(headingLines("````\n# x\n```\n# y\n````\n# Titolo")).toEqual([6]);
    });

    it("accepts a longer closing fence", () => {
      expect(headingLines("```\n# x\n`````\n# Titolo")).toEqual([4]);
    });

    it("does not close on a fence with trailing text", () => {
      expect(headingLines("```\n# x\n``` foo\n# Titolo")).toEqual([]);
    });

    it("runs to the end of the document when unclosed", () => {
      expect(headingLines("# Uno\n```\n# dentro")).toEqual([1]);
    });

    it("keeps Setext text outside the block counted correctly", () => {
      const md = ["```", "codice", "```", "Titolo", "---"].join("\n");
      expect(headingLines(md)).toEqual([4]);
    });
  });

  describe("line endings", () => {
    it("handles CRLF line endings", () => {
      expect(headingLines("# Uno\r\ntesto\r\n## Due\r\n")).toEqual([1, 3]);
    });

    it("handles CRLF in frontmatter and fences", () => {
      const md = "---\r\n# x\r\n---\r\n```\r\n# y\r\n```\r\n# Titolo";
      expect(headingLines(md)).toEqual([7]);
    });

    it("handles CRLF in Setext headings", () => {
      expect(headingLines("Titolo\r\n===\r\n")).toEqual([1]);
    });
  });

  it("returns an empty list for empty text", () => {
    expect(headingLines("")).toEqual([]);
  });

  it("returns an empty list for text without headings", () => {
    expect(headingLines("solo testo\n\naltro testo")).toEqual([]);
  });
});

describe("previewScrollTop", () => {
  const big = { scrollHeight: 1000, clientHeight: 200 };

  it("returns 0 at the first line with no anchors", () => {
    expect(previewScrollTop(1, 100, [], big.scrollHeight, big.clientHeight)).toBe(0);
  });

  it("returns max at the last line with no anchors", () => {
    expect(previewScrollTop(100, 100, [], big.scrollHeight, big.clientHeight)).toBe(800);
  });

  it("interpolates linearly with no anchors", () => {
    expect(previewScrollTop(50.5, 100, [], big.scrollHeight, big.clientHeight)).toBeCloseTo(
      (49.5 / 99) * 800,
    );
  });

  it("uses the anchor top when the line matches an anchor", () => {
    expect(previewScrollTop(50, 100, [{ line: 50, top: 300 }], big.scrollHeight, big.clientHeight)).toBe(300);
  });

  it("interpolates between the start and an anchor", () => {
    expect(
      previewScrollTop(25, 100, [{ line: 50, top: 300 }], big.scrollHeight, big.clientHeight),
    ).toBeCloseTo((24 / 49) * 300);
  });

  it("interpolates between an anchor and the end", () => {
    expect(
      previewScrollTop(75, 100, [{ line: 50, top: 300 }], big.scrollHeight, big.clientHeight),
    ).toBeCloseTo(550);
  });

  it("returns 0 whenever the content fits the viewport", () => {
    expect(previewScrollTop(1, 100, [], 200, 200)).toBe(0);
    expect(previewScrollTop(100, 100, [], 150, 200)).toBe(0);
    expect(previewScrollTop(50, 100, [{ line: 50, top: 300 }], 100, 200)).toBe(0);
  });

  it("uses the anchors as the points of the curve", () => {
    const anchors = [
      { line: 10, top: 100 },
      { line: 20, top: 400 },
    ];
    expect(previewScrollTop(15, 100, anchors, big.scrollHeight, big.clientHeight)).toBeCloseTo(250);
    expect(previewScrollTop(20, 100, anchors, big.scrollHeight, big.clientHeight)).toBe(400);
    // Between the last anchor (20, 400) and the end (100, 800).
    expect(previewScrollTop(60, 100, anchors, big.scrollHeight, big.clientHeight)).toBeCloseTo(600);
  });

  it("sorts the anchors by line", () => {
    const anchors = [
      { line: 20, top: 400 },
      { line: 10, top: 100 },
    ];
    expect(previewScrollTop(15, 100, anchors, big.scrollHeight, big.clientHeight)).toBeCloseTo(250);
  });

  it("ignores an anchor with a line below 1", () => {
    expect(
      previewScrollTop(25, 100, [{ line: 0, top: 500 }], big.scrollHeight, big.clientHeight),
    ).toBeCloseTo((24 / 99) * 800);
  });

  it("ignores an anchor with a line above totalLines", () => {
    expect(
      previewScrollTop(50, 100, [{ line: 101, top: 500 }], big.scrollHeight, big.clientHeight),
    ).toBeCloseTo((49 / 99) * 800);
  });

  it("ignores an anchor whose top is below the previous point", () => {
    const anchors = [
      { line: 10, top: 100 },
      { line: 20, top: 50 },
    ];
    expect(previewScrollTop(20, 100, anchors, big.scrollHeight, big.clientHeight)).toBeCloseTo(
      100 + (10 / 90) * 700,
    );
  });

  it("ignores an anchor on the same line as the previous point", () => {
    const anchors = [
      { line: 10, top: 100 },
      { line: 10, top: 300 },
    ];
    expect(previewScrollTop(10, 100, anchors, big.scrollHeight, big.clientHeight)).toBe(100);
  });

  it("ignores an anchor on line 1", () => {
    expect(
      previewScrollTop(1, 100, [{ line: 1, top: 500 }], big.scrollHeight, big.clientHeight),
    ).toBe(0);
  });

  it("accepts an anchor with top equal to the previous top", () => {
    const anchors = [
      { line: 10, top: 100 },
      { line: 20, top: 100 },
    ];
    expect(previewScrollTop(15, 100, anchors, big.scrollHeight, big.clientHeight)).toBe(100);
  });

  it("ignores a non-finite anchor", () => {
    const anchors = [
      { line: Number.NaN, top: 300 },
      { line: 50, top: Number.POSITIVE_INFINITY },
    ];
    expect(previewScrollTop(25, 100, anchors, big.scrollHeight, big.clientHeight)).toBeCloseTo(
      (24 / 99) * 800,
    );
  });

  it("does not add an end point when an anchor sits on the last line", () => {
    const anchors = [{ line: 100, top: 500 }];
    expect(previewScrollTop(50, 100, anchors, big.scrollHeight, big.clientHeight)).toBeCloseTo(
      (49 / 99) * 500,
    );
    expect(previewScrollTop(100, 100, anchors, big.scrollHeight, big.clientHeight)).toBe(500);
  });

  it("treats totalLines below 1 as 1", () => {
    expect(previewScrollTop(1, 0, [], big.scrollHeight, big.clientHeight)).toBe(0);
    expect(previewScrollTop(5, -3, [], big.scrollHeight, big.clientHeight)).toBe(0);
  });

  it("clamps the line to [1, totalLines]", () => {
    expect(previewScrollTop(-10, 100, [], big.scrollHeight, big.clientHeight)).toBe(0);
    expect(previewScrollTop(500, 100, [], big.scrollHeight, big.clientHeight)).toBe(800);
  });

  it("clamps the result to [0, max] when the anchors are above max", () => {
    const anchors = [{ line: 50, top: 5000 }];
    const result = previewScrollTop(40, 100, anchors, big.scrollHeight, big.clientHeight);
    expect(result).toBeGreaterThanOrEqual(0);
    expect(result).toBeLessThanOrEqual(800);
  });

  it("returns 0 for every line when max is 0", () => {
    expect(previewScrollTop(1, 100, [{ line: 50, top: 300 }], 200, 200)).toBe(0);
    expect(previewScrollTop(100, 100, [], 200, 200)).toBe(0);
  });
});
