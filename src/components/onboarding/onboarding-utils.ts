import { useAppStore } from "@/stores/app-store";

export const CARD_WIDTH = 420;
export const CARD_GAP = 14;
export const VIEWPORT_MARGIN = 12;

export type StepAction = "open-command-palette";

export interface RectLike {
  top: number;
  left: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export interface CardPos {
  top: number;
  left: number;
  placement: "bottom" | "top" | "right" | "left" | "center";
}

export function getViewport(): ViewportSize {
  return { width: window.innerWidth, height: window.innerHeight };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function clampLeft(left: number, cardWidth: number, viewport: ViewportSize): number {
  return clamp(left, VIEWPORT_MARGIN, viewport.width - cardWidth - VIEWPORT_MARGIN);
}

function clampTop(top: number, cardHeight: number, viewport: ViewportSize): number {
  return clamp(top, VIEWPORT_MARGIN, viewport.height - cardHeight - VIEWPORT_MARGIN);
}

export function defaultCardWidth(): number {
  return Math.min(CARD_WIDTH, window.innerWidth * 0.9);
}

/** Compute a position for the tooltip card relative to an anchor rect.
 * Preference order is below, above, right, left; every candidate is clamped
 * inside the viewport so small windows do not push the card off-screen. */
export function positionForRect(
  rect: RectLike,
  cardWidth: number,
  cardHeight: number,
  viewport: ViewportSize = getViewport(),
): CardPos {
  const centeredLeft = rect.left + rect.width / 2 - cardWidth / 2;
  const centeredTop = rect.top + rect.height / 2 - cardHeight / 2;

  const candidates: CardPos[] = [
    {
      top: rect.bottom + CARD_GAP,
      left: clampLeft(centeredLeft, cardWidth, viewport),
      placement: "bottom",
    },
    {
      top: rect.top - CARD_GAP - cardHeight,
      left: clampLeft(centeredLeft, cardWidth, viewport),
      placement: "top",
    },
    {
      top: clampTop(centeredTop, cardHeight, viewport),
      left: rect.right + CARD_GAP,
      placement: "right",
    },
    {
      top: clampTop(centeredTop, cardHeight, viewport),
      left: rect.left - CARD_GAP - cardWidth,
      placement: "left",
    },
  ];

  for (const candidate of candidates) {
    if (
      candidate.top >= VIEWPORT_MARGIN &&
      candidate.left >= VIEWPORT_MARGIN &&
      candidate.top + cardHeight <= viewport.height - VIEWPORT_MARGIN &&
      candidate.left + cardWidth <= viewport.width - VIEWPORT_MARGIN
    ) {
      return candidate;
    }
  }

  const spaces = [
    viewport.height - VIEWPORT_MARGIN - rect.bottom,
    rect.top - VIEWPORT_MARGIN,
    viewport.width - VIEWPORT_MARGIN - rect.right,
    rect.left - VIEWPORT_MARGIN,
  ];
  const bestIndex = spaces.indexOf(Math.max(...spaces));
  const fallback = candidates[bestIndex] ?? candidates[0]!;

  return {
    top: clampTop(fallback.top, cardHeight, viewport),
    left: clampLeft(fallback.left, cardWidth, viewport),
    placement: fallback.placement,
  };
}

export function centerPosition(
  cardWidth: number,
  cardHeight: number,
  viewport: ViewportSize = getViewport(),
): CardPos {
  return {
    top: clampTop(viewport.height / 2 - cardHeight / 2, cardHeight, viewport),
    left: clampLeft(viewport.width / 2 - cardWidth / 2, cardWidth, viewport),
    placement: "center",
  };
}

export function runStepAction(action: StepAction): void {
  if (action === "open-command-palette") {
    const { setCommandPaletteInitialQuery, setCommandPaletteVisible } = useAppStore.getState();
    setCommandPaletteInitialQuery("");
    setCommandPaletteVisible(true);
  }
}
