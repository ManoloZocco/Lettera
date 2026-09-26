import { describe, expect, it } from "vitest";
import { isBlankHtml } from "./html-content";

describe("isBlankHtml", () => {
  it.each(["", "   ", "<p></p>", "<p><br></p>", "<p>&nbsp;</p>", "\n<p>\n</p>\n"])(
    "treats %j as blank",
    (html) => expect(isBlankHtml(html)).toBe(true),
  );

  it.each([
    "<p>ciao</p>",
    "<h1></h1><p>testo</p>",
    '<p><img src="localfile://x.png"></p>',
    "<table><tr><td></td></tr></table>",
    "<hr>",
    "<pre><code></code></pre>",
    "__IMAGE__:localfile://photo.png",
  ])("treats %j as having content", (html) => expect(isBlankHtml(html)).toBe(false));
});
