import { describe, expect, it, afterEach } from "vitest";
import {
  findBestFontSizeForContent,
  contentFitsAtFontSize,
  adjustSlidesFontSizeForLayout,
} from "../src/components/card-mode/useCardDocument";
import {
  CARD_META_GAP,
  CARD_META_HEIGHT,
  CARD_REF_WIDTH,
  cardRefHeight,
  getCardDimensions,
} from "../src/components/card-mode/card-layout";
import type { CardSettings, SlideData } from "../src/components/card-mode/types";
import { DEFAULT_CARD_SETTINGS, DEFAULT_MARGINS } from "../src/components/card-mode/types";

/** Base settings for the layout tests (9:16 story format). */
function makeSettings(overrides: Partial<CardSettings> = {}): CardSettings {
  return {
    ...DEFAULT_CARD_SETTINGS,
    fontSize: 18,
    fontSizeMin: 10,
    safeMargins: { ...DEFAULT_MARGINS["9:16"] },
    ...overrides,
  };
}

describe("findBestFontSizeForContent", () => {
  const originalOffsetHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight");

  afterEach(() => {
    if (originalOffsetHeight) {
      Object.defineProperty(HTMLElement.prototype, "offsetHeight", originalOffsetHeight);
    } else {
      // @ts-ignore
      delete HTMLElement.prototype.offsetHeight;
    }
  });

  it("returns settings.fontSizeMin when the content overflows even at the minimum font size", () => {
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
      configurable: true,
      get() {
        const fs = parseFloat(this.style.fontSize) || 16;
        return 50 * fs * 1.5;
      },
    });

    const settings: CardSettings = {
      cardMode: true,
      aspectRatio: "9:16",
      background: { type: "solid", color: "#ffffff" },
      fonts: { title: "Inter", body: "Literata", footer: "Inter" },
      fontSize: 18,
      fontSizeMin: 10,
      spacing: { lineHeight: "normal", paragraphGap: "normal" },
      alignment: "left",
      pageNumber: { enabled: false, format: "current/total", position: "bottom-right" },
      header: { enabled: false, text: "", font: "Inter" },
      footer: { enabled: false, text: "", font: "Inter" },
      safeMargins: { top: 74, bottom: 52, left: 24, right: 24 },
      exportOptions: {
        format: "png",
        resolution: "2x",
        scope: "current",
        zip: false,
        jpegQuality: 0.9,
        watermark: {
          enabled: false,
          text: "Lettera",
          position: "bottom-right",
          opacity: 0.8,
        },
      },
    };

    const longHtml = "<h1>Overwhelming Title</h1>" + "<p>This is a paragraph that is repeated many times to force an overflow.</p>".repeat(50);
    const bestFontSize = findBestFontSizeForContent(longHtml, settings);
    expect(bestFontSize).toBe(settings.fontSizeMin);
  });

  it("returns a matching font size if one can make it fit within available height", () => {
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
      configurable: true,
      get() {
        const fs = parseFloat(this.style.fontSize) || 16;
        return fs * 30;
      },
    });

    const settings: CardSettings = {
      cardMode: true,
      aspectRatio: "9:16",
      background: { type: "solid", color: "#ffffff" },
      fonts: { title: "Inter", body: "Literata", footer: "Inter" },
      fontSize: 18,
      fontSizeMin: 10,
      spacing: { lineHeight: "normal", paragraphGap: "normal" },
      alignment: "left",
      pageNumber: { enabled: false, format: "current/total", position: "bottom-right" },
      header: { enabled: false, text: "", font: "Inter" },
      footer: { enabled: false, text: "", font: "Inter" },
      safeMargins: { top: 74, bottom: 52, left: 24, right: 24 },
      exportOptions: {
        format: "png",
        resolution: "2x",
        scope: "current",
        zip: false,
        jpegQuality: 0.9,
        watermark: {
          enabled: false,
          text: "Lettera",
          position: "bottom-right",
          opacity: 0.8,
        },
      },
    };

    const longHtml = "<p>Some text</p>";
    const bestFontSize = findBestFontSizeForContent(longHtml, settings);
    expect(bestFontSize).toBe(14);
  });
});

describe("getCardDimensions", () => {
  it("keeps the text inside the safe margins", () => {
    const settings = makeSettings();
    const { availableWidth, availableHeight } = getCardDimensions(settings);
    const m = settings.safeMargins;

    expect(availableWidth).toBe(CARD_REF_WIDTH - m.left - m.right);
    expect(availableHeight).toBe(cardRefHeight("9:16") - m.top - m.bottom);
  });

  it("reserves room for the page number strip even when header and footer are off", () => {
    const settings = makeSettings({
      pageNumber: { enabled: true, format: "current/total", position: "bottom-right" },
    });
    const bare = getCardDimensions(makeSettings());
    const withPageNumber = getCardDimensions(settings);

    expect(withPageNumber.availableHeight).toBe(
      bare.availableHeight - (CARD_META_HEIGHT + CARD_META_GAP),
    );
  });

  it("reserves room for header and footer only when they carry content", () => {
    const empty = getCardDimensions(
      makeSettings({ header: { enabled: true, text: "", font: "Inter" } }),
    );
    const filled = getCardDimensions(
      makeSettings({ header: { enabled: true, text: "Title", font: "Inter" } }),
    );

    expect(empty.availableHeight).toBe(getCardDimensions(makeSettings()).availableHeight);
    expect(filled.availableHeight).toBe(
      empty.availableHeight - (CARD_META_HEIGHT + CARD_META_GAP),
    );
  });

  it("honours the per-slide hideHeader override", () => {
    const settings = makeSettings({
      header: { enabled: true, text: "Title", font: "Inter" },
    });
    expect(getCardDimensions(settings, { hideHeader: true }).availableHeight).toBe(
      getCardDimensions(makeSettings()).availableHeight,
    );
  });

  it("never returns a negative text area for absurd margins", () => {
    const settings = makeSettings({
      safeMargins: { top: 900, bottom: 900, left: 400, right: 400 },
    });
    const { availableWidth, availableHeight } = getCardDimensions(settings);
    expect(availableWidth).toBeGreaterThan(0);
    expect(availableHeight).toBeGreaterThan(0);
  });
});

describe("auto-shrink bounds", () => {
  const originalOffsetHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight");

  afterEach(() => {
    if (originalOffsetHeight) {
      Object.defineProperty(HTMLElement.prototype, "offsetHeight", originalOffsetHeight);
    } else {
      // @ts-ignore
      delete HTMLElement.prototype.offsetHeight;
    }
  });

  /** Content height proportional to the font size: fits only below `limit`. */
  const mockHeight = (heightPerPx: number) => {
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
      configurable: true,
      get() {
        const fs = parseFloat(this.style.fontSize) || 16;
        return fs * heightPerPx;
      },
    });
  };

  it("shrinks down to the minimum — never below it — when only the minimum fits", () => {
    const settings = makeSettings({ fontSizeMin: 7 });
    const { availableHeight } = getCardDimensions(settings);
    // Fits at 7.05px and below only.
    mockHeight(availableHeight / 7.05);

    const best = findBestFontSizeForContent("<p>Long text</p>", settings);
    expect(best).toBe(7);
    expect(best).toBeGreaterThanOrEqual(settings.fontSizeMin);
    expect(contentFitsAtFontSize("<p>Long text</p>", settings, best!)).toBe(true);
  });

  it("reports that the content does not fit when even the minimum overflows", () => {
    const settings = makeSettings({ fontSizeMin: 7 });
    const { availableHeight } = getCardDimensions(settings);
    mockHeight(availableHeight); // 1px of font = the whole card

    const best = findBestFontSizeForContent("<p>Long text</p>", settings);
    expect(best).toBe(settings.fontSizeMin);
    expect(contentFitsAtFontSize("<p>Long text</p>", settings, best!)).toBe(false);
  });

  it("returns null (no override) when the content fits at the full size", () => {
    const settings = makeSettings();
    const { availableHeight } = getCardDimensions(settings);
    mockHeight(availableHeight / (settings.fontSize * 2));

    expect(findBestFontSizeForContent("<p>Short</p>", settings)).toBeNull();
  });

  it("never returns more than the global font size", () => {
    const settings = makeSettings();
    const { availableHeight } = getCardDimensions(settings);
    mockHeight(availableHeight / (settings.fontSize - 1));

    const best = findBestFontSizeForContent("<p>Text</p>", settings);
    expect(best).not.toBeNull();
    expect(best!).toBeLessThanOrEqual(settings.fontSize);
    expect(best!).toBeGreaterThanOrEqual(settings.fontSizeMin);
  });

  it("clamps a minimum larger than the base font size", () => {
    const settings = makeSettings({ fontSize: 12, fontSizeMin: 20 });
    const { availableHeight } = getCardDimensions(settings);
    mockHeight(availableHeight); // nothing fits

    expect(findBestFontSizeForContent("<p>Text</p>", settings)).toBe(12);
  });
});

describe("adjustSlidesFontSizeForLayout", () => {
  it("adjusts font size of each slide individually and preserves slide boundaries", () => {
    const settings: CardSettings = {
      cardMode: true,
      aspectRatio: "9:16",
      background: { type: "solid", color: "#ffffff" },
      fonts: { title: "Inter", body: "Literata", footer: "Inter" },
      fontSize: 18,
      fontSizeMin: 10,
      spacing: { lineHeight: "normal", paragraphGap: "normal" },
      alignment: "left",
      pageNumber: { enabled: false, format: "current/total", position: "bottom-right" },
      header: { enabled: false, text: "", font: "Inter" },
      footer: { enabled: false, text: "", font: "Inter" },
      safeMargins: { top: 74, bottom: 52, left: 24, right: 24 },
      exportOptions: {
        format: "png",
        resolution: "2x",
        scope: "current",
        zip: false,
        jpegQuality: 0.9,
        watermark: {
          enabled: false,
          text: "Lettera",
          position: "bottom-right",
          opacity: 0.8,
        },
      },
    };

    const slides: SlideData[] = [
      { id: "slide-1", content: "<p>Short slide</p>" },
      { id: "slide-2", content: "<p>Very long slide</p>".repeat(50) }
    ];

    // Mock offsetHeight so slide-2 overflows
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
      configurable: true,
      get() {
        const fs = parseFloat(this.style.fontSize) || 16;
        // If it contains "very long", simulate overflow
        if (this.innerHTML.includes("Very long")) {
          return 50 * fs * 1.5;
        }
        // Short fits
        return fs * 10;
      },
    });

    const adjusted = adjustSlidesFontSizeForLayout(slides, settings);

    expect(adjusted).toHaveLength(2);
    expect(adjusted[0].id).toBe("slide-1");
    expect(adjusted[0].overrides?.fontSize).toBeUndefined(); // fits without override
    expect(adjusted[1].id).toBe("slide-2");
    expect(adjusted[1].overrides?.fontSize).toBe(settings.fontSizeMin); // shrunken to min
  });
});
