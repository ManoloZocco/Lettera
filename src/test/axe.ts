import axe from "axe-core";

/**
 * Runs axe-core on a rendered tree and returns the violations as short lines.
 *
 * jsdom has no layout, so the rules that need it (colour contrast, target
 * size, scrollable regions) are off here: contrast is covered by the token
 * tests in `accent-contrast.test.ts`, and the rest by scans in a real browser.
 */
export async function axeViolations(root: Element): Promise<string[]> {
  const results = await axe.run(root, {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
    rules: {
      "color-contrast": { enabled: false },
      "target-size": { enabled: false },
      "scrollable-region-focusable": { enabled: false },
      region: { enabled: false },
    },
  });
  return results.violations.flatMap((v) =>
    v.nodes.map((n) => `${v.id}: ${n.target.join(" ")} (${n.failureSummary?.split("\n")[1]?.trim() ?? v.help})`),
  );
}
