import type { CSSProperties } from "react";

import type { AspectRatio, CardSettings } from "./types";
import { ASPECT_RATIO_SIZES, LINE_HEIGHT_VALUES, PARAGRAPH_GAP_VALUES } from "./types";

/**
 * Card geometry is expressed in *reference pixels*: the size an element would
 * have on a card rendered CARD_REF_WIDTH px wide (the size used by the editor
 * pane). At render time every length is multiplied by `--card-unit`, a
 * container-query unit that equals 1px at the reference width and scales with
 * the card, so the editor preview, the panorama, the presenter deck and the
 * exported image all share the exact same proportions.
 */
export const CARD_REF_WIDTH = 320;

/** Height of the header/footer strips (reference px). */
export const CARD_META_HEIGHT = 16;
/** Font size inside the header/footer strips (reference px). */
export const CARD_META_FONT_SIZE = 12;
/** Gap between a header/footer strip and the main text zone (reference px). */
export const CARD_META_GAP = 10;

/** Height, in reference px, of a card with the given aspect ratio. */
export function cardRefHeight(aspectRatio: AspectRatio): number {
  const size = ASPECT_RATIO_SIZES[aspectRatio] ?? ASPECT_RATIO_SIZES["9:16"];
  return (CARD_REF_WIDTH * size.height) / size.width;
}

export interface CardZoneOptions {
  /** Per-slide override: header hidden on this card. */
  hideHeader?: boolean;
  /** Per-slide override: footer hidden on this card. */
  hideFooter?: boolean;
  /** Per-slide override: title replacing the global header text. */
  title?: string;
}

export interface CardZones {
  showHeader: boolean;
  showFooter: boolean;
  headerText: string;
  footerText: string;
  pnInHeader: boolean;
  pnInFooter: boolean;
  pnOnLeft: boolean;
  pageNumberEnabled: boolean;
}

/**
 * Single source of truth for which meta strips a card actually renders.
 * Both the renderers and the height measurement rely on it, so the space
 * reserved while measuring always matches the space taken on screen.
 */
export function cardMetaZones(
  settings: CardSettings,
  opts: CardZoneOptions = {},
): CardZones {
  const pageNumberEnabled = settings.pageNumber.enabled;
  const pnInHeader = pageNumberEnabled && settings.pageNumber.position.startsWith("top");
  const pnInFooter = pageNumberEnabled && settings.pageNumber.position.startsWith("bottom");

  const headerText = (opts.title || settings.header.text || "").trim();
  const footerText = (settings.footer.text || "").trim();

  const showHeader =
    (settings.header.enabled && !opts.hideHeader && headerText.length > 0) || pnInHeader;
  const showFooter =
    (settings.footer.enabled && !opts.hideFooter && footerText.length > 0) || pnInFooter;

  return {
    showHeader,
    showFooter,
    headerText,
    footerText,
    pnInHeader,
    pnInFooter,
    pnOnLeft: settings.pageNumber.position.endsWith("left"),
    pageNumberEnabled,
  };
}

/**
 * Space left for the body text inside the safe area, in reference px.
 *
 * The safe margins are the padding of the card's inner container, so header
 * and footer live *inside* them; each visible strip therefore subtracts its own
 * height plus the gap that separates it from the text.
 */
export function getCardDimensions(settings: CardSettings, opts: CardZoneOptions = {}) {
  const m = settings.safeMargins;
  const { showHeader, showFooter } = cardMetaZones(settings, opts);

  const reserved =
    (showHeader ? CARD_META_HEIGHT + CARD_META_GAP : 0) +
    (showFooter ? CARD_META_HEIGHT + CARD_META_GAP : 0);

  const availableWidth = Math.max(1, CARD_REF_WIDTH - m.left - m.right);
  const availableHeight = Math.max(
    1,
    cardRefHeight(settings.aspectRatio) - m.top - m.bottom - reserved,
  );

  return { availableWidth, availableHeight };
}

/**
 * Custom properties applied to the `.card-slide` element. They drive every
 * length inside the card through `--card-unit`, so a single set of values
 * works at any render size.
 */
export function cardLayoutVars(settings: CardSettings, fontSize?: number): CSSProperties {
  const m = settings.safeMargins;
  return {
    ["--card-margin-top" as string]: m.top,
    ["--card-margin-right" as string]: m.right,
    ["--card-margin-bottom" as string]: m.bottom,
    ["--card-margin-left" as string]: m.left,
    ["--card-font-size" as string]: fontSize ?? settings.fontSize,
    ["--card-paragraph-gap" as string]: PARAGRAPH_GAP_VALUES[settings.spacing.paragraphGap],
    ["--card-line-height" as string]: LINE_HEIGHT_VALUES[settings.spacing.lineHeight],
  } as CSSProperties;
}
