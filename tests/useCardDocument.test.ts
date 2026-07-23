import { describe, expect, it, afterEach } from "vitest";
import { findBestFontSizeForContent, adjustSlidesFontSizeForLayout } from "../src/components/card-mode/useCardDocument";
import type { CardSettings, SlideData } from "../src/components/card-mode/types";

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
