/** Space kept between a panel and its button, and between a panel and the window edge. */
const GAP = 8;

/**
 * Where a panel opening upwards from a button goes, in fixed coordinates.
 *
 * The status bar scrolls horizontally, so a panel positioned inside it is
 * clipped away: panels opened from it are portalled to the body and placed
 * with this instead. The panel is aligned with the button's left or right
 * edge, and moved back inside the window when that would push it out.
 */
export function anchorAbove(
  button: { left: number; right: number; top: number },
  panelWidth: number,
  viewport: { width: number; height: number },
  align: "left" | "right",
): { bottom: number; left: number } {
  const wanted = align === "left" ? button.left : button.right - panelWidth;
  const left = Math.max(GAP, Math.min(wanted, viewport.width - panelWidth - GAP));
  return { bottom: viewport.height - button.top + GAP, left };
}
