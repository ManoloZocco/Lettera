import type { CardSettings } from "./types";

/** Relative luminance of a hex color (sRGB). Returns 0–1. */
function hexLuminance(hex: string): number {
  const raw = hex.replace("#", "");
  const r = parseInt(raw.substring(0, 2), 16) / 255;
  const g = parseInt(raw.substring(2, 4), 16) / 255;
  const b = parseInt(raw.substring(4, 6), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/** Pick a contrasting text color for the given background hex. */
export function contrastText(bg: string): string {
  return hexLuminance(bg) < 0.5 ? "#ffffff" : "#1a1a1a";
}

/** Build the CSS background value from CardSettings.background. */
export function cardBackground(bg: CardSettings["background"]): string {
  if (bg.type === "gradient" && bg.gradient) {
    return `linear-gradient(${bg.gradient.direction}, ${bg.gradient.from}, ${bg.gradient.to})`;
  }
  return bg.color;
}

/** Dominant color used for text contrast decisions. */
export function dominantColor(bg: CardSettings["background"]): string {
  if (bg.type === "gradient" && bg.gradient) return bg.gradient.from;
  return bg.color;
}

/** Returns a CSS rgba value for text selection that contrasts with the card background. */
export function selectionColor(bg: CardSettings["background"]): string {
  const color = dominantColor(bg);
  const light = hexLuminance(color) >= 0.5;
  // On light backgrounds: dark semi-transparent selection
  // On dark backgrounds: light semi-transparent selection
  return light ? "rgba(0, 0, 0, 0.2)" : "rgba(255, 255, 255, 0.25)";
}
