import { parse, stringify } from "yaml";
import { markdownToHtml, htmlToMarkdown } from "@/lib/markdown";
import {
  CardDocument,
  CardSettings,
  SlideData,
  SlideOverrides,
  DEFAULT_CARD_SETTINGS,
} from "./types";
import type { ExportOptions, WatermarkOptions } from "./types";

// --- Export options hydration (back-compat with older docs) ---

function mergeExportOptions(
  fromYaml: Partial<ExportOptions> | undefined,
): ExportOptions {
  const defaults = DEFAULT_CARD_SETTINGS.exportOptions;
  if (!fromYaml || typeof fromYaml !== "object") {
    return { ...defaults, watermark: { ...defaults.watermark } };
  }
  const watermark: WatermarkOptions = {
    ...defaults.watermark,
    ...((fromYaml.watermark as Partial<WatermarkOptions>) ?? {}),
  };
  return {
    ...defaults,
    ...fromYaml,
    watermark,
  };
}

// --- Parsing ---

export function parseCardDocument(raw: string): CardDocument {
  // Normalize Windows line endings
  const normalized = raw.replace(/\r\n/g, "\n");

  // Extract YAML frontmatter between leading --- delimiters
  const fmMatch = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);

  let parsedYaml: Record<string, unknown> = {};
  let body = normalized;

  if (fmMatch) {
    try {
      parsedYaml = (parse(fmMatch[1]!) as Record<string, unknown>) ?? {};
    } catch {
      parsedYaml = {};
    }
    body = fmMatch[2] ?? "";
  }

  // Deep-merge parsed YAML into DEFAULT_CARD_SETTINGS (nested objects merged individually)
  const settings: CardSettings = {
    ...DEFAULT_CARD_SETTINGS,
    ...(parsedYaml as Partial<CardSettings>),
    cardMode: true,
    fonts: {
      ...DEFAULT_CARD_SETTINGS.fonts,
      ...((parsedYaml.fonts as Partial<CardSettings["fonts"]>) ?? {}),
    },
    spacing: {
      ...DEFAULT_CARD_SETTINGS.spacing,
      ...((parsedYaml.spacing as Partial<CardSettings["spacing"]>) ?? {}),
    },
    pageNumber: {
      ...DEFAULT_CARD_SETTINGS.pageNumber,
      ...((parsedYaml.pageNumber as Partial<CardSettings["pageNumber"]>) ?? {}),
    },
    header: {
      ...DEFAULT_CARD_SETTINGS.header,
      ...((parsedYaml.header as Partial<CardSettings["header"]>) ?? {}),
    },
    footer: {
      ...DEFAULT_CARD_SETTINGS.footer,
      ...((parsedYaml.footer as Partial<CardSettings["footer"]>) ?? {}),
    },
    safeMargins: {
      ...DEFAULT_CARD_SETTINGS.safeMargins,
      ...((parsedYaml.safeMargins as Partial<CardSettings["safeMargins"]>) ?? {}),
    },
    background: {
      ...DEFAULT_CARD_SETTINGS.background,
      ...((parsedYaml.background as Partial<CardSettings["background"]>) ?? {}),
      gradient:
        (parsedYaml.background as CardSettings["background"])?.gradient ??
        DEFAULT_CARD_SETTINGS.background.gradient,
    },
    exportOptions: mergeExportOptions(
      parsedYaml.exportOptions as Partial<ExportOptions> | undefined,
    ),
  };

  // Split body on raw \n---\n BEFORE any markdownToHtml conversion
  // This prevents marked from converting --- into <hr> tags
  const rawSlides = body.split("\n---\n");

  const slides: SlideData[] = rawSlides.map((slideRaw) => {
    const trimmed = slideRaw.trim();

    // Check for per-slide overrides comment at the start
    // Format: <!-- card: {"key":"value"} -->
    let overrides: SlideOverrides | undefined;
    let contentMd = trimmed;

    const overrideMatch = trimmed.match(/^<!--\s*card:\s*(\{[\s\S]*?\})\s*-->/);
    if (overrideMatch) {
      try {
        overrides = JSON.parse(overrideMatch[1]!) as SlideOverrides;
      } catch {
        overrides = undefined;
      }
      // Remove the override comment from the content
      contentMd = trimmed.slice(overrideMatch[0].length).trim();
    }

    const html = markdownToHtml(contentMd);

    const slide: SlideData = {
      id: crypto.randomUUID(),
      content: html,
    };
    if (overrides !== undefined) {
      slide.overrides = overrides;
    }
    return slide;
  });

  // Ensure at least one slide exists
  if (slides.length === 0) {
    slides.push({ id: crypto.randomUUID(), content: "" });
  }

  return { settings, slides };
}

// --- Serialization ---

export function serializeCardDocument(doc: CardDocument): string {
  const { settings, slides } = doc;

  // Build YAML frontmatter with explicit field list
  const frontmatterObj = {
    cardMode: settings.cardMode,
    aspectRatio: settings.aspectRatio,
    background: settings.background,
    fonts: settings.fonts,
    fontSize: settings.fontSize,
    fontSizeMin: settings.fontSizeMin,
    spacing: settings.spacing,
    alignment: settings.alignment,
    pageNumber: settings.pageNumber,
    header: settings.header,
    footer: settings.footer,
    safeMargins: settings.safeMargins,
    exportOptions: settings.exportOptions,
  };

  const frontmatter = stringify(frontmatterObj);

  // Serialize each slide
  const serializedSlides = slides.map((slide) => {
    const md = htmlToMarkdown(slide.content);

    if (slide.overrides && Object.keys(slide.overrides).length > 0) {
      return `<!-- card: ${JSON.stringify(slide.overrides)} -->\n\n${md}`;
    }
    return md;
  });

  const slidesText = serializedSlides.join("\n\n---\n\n");

  // Add extra newlines around frontmatter to prevent markdown parsers
  // from incorrectly rendering it as a Setext H2 when opened in HTML mode.
  return `---\n\n${frontmatter}\n---\n\n${slidesText}`;
}

// --- Exit ---

export function cardSlidesToHtml(slides: SlideData[]): string {
  // Round-trip through markdown normalizes TipTap-internal HTML for the standard editor
  const markdownParts = slides.map((slide) => htmlToMarkdown(slide.content));
  const joinedMd = markdownParts.join("\n\n---\n\n");
  return markdownToHtml(joinedMd);
}

// --- Smart transition (auto-pagination by overflow) ---

import { ASPECT_RATIO_SIZES, LINE_HEIGHT_VALUES, PARAGRAPH_GAP_VALUES } from "./types";

/** Split markdown on blank lines. Fenced code blocks are not treated specially (known limitation). */
export function splitMarkdownIntoParagraphBlocks(md: string): string[] {
  const normalized = md.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];
  return normalized
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/**
 * Measures HTML content height in a simulated card environment.
 * The measurement container replicates the card-zone-text styling.
 */
export function measureContentHeight(
  html: string,
  width: number,
  fontSize: number,
  lineHeight: number,
  paragraphGap: number,
  fontFamily: string
): number {
  if (typeof document === "undefined") return 0;

  // Crea un wrapper con la classe .card-zone-text per abbinare le regole CSS delle card reali
  const wrapper = document.createElement("div");
  wrapper.className = "card-zone-text";
  wrapper.style.position = "absolute";
  wrapper.style.visibility = "hidden";
  wrapper.style.width = `${width}px`;
  wrapper.style.fontSize = `${fontSize}px`;
  wrapper.style.lineHeight = String(lineHeight);
  wrapper.style.fontFamily = fontFamily;
  wrapper.style.setProperty("--paragraph-gap", `${paragraphGap}px`);

  const container = document.createElement("div");
  container.className = "tiptap ProseMirror";
  container.style.setProperty("padding-bottom", "0", "important"); // Forza a 0 sovrascrivendo il 50vh globale
  container.innerHTML = html;

  wrapper.appendChild(container);
  document.body.appendChild(wrapper);
  const height = wrapper.offsetHeight;
  document.body.removeChild(wrapper);
  return height;
}

/** 
 * Get available card dimensions from settings.
 * Scales from export resolution to the rendering size (320px max-width).
 */
export function getCardDimensions(settings: CardSettings) {
  const exportSize = ASPECT_RATIO_SIZES[settings.aspectRatio];
  const RENDER_WIDTH = 320; // matches .card-slide { max-width: 320px }
  const scale = RENDER_WIDTH / exportSize.width;
  const renderHeight = exportSize.height * scale;

  const margins = settings.safeMargins;

  const availableWidth = RENDER_WIDTH - margins.left - margins.right;
  // Reserve space for header/footer (at render scale)
  const headerFooterReserve =
    (settings.header.enabled ? 24 : 0) + (settings.footer.enabled ? 24 : 0);
  const availableHeight =
    renderHeight - margins.top - margins.bottom - headerFooterReserve;
  return { availableWidth, availableHeight };
}

/**
 * Split a markdown paragraph into sentences for sub-paragraph pagination.
 * Splits on sentence-ending punctuation followed by a space.
 */
function splitIntoSentences(text: string): string[] {
  // Split on sentence boundaries: period, question mark, exclamation mark followed by space
  const parts = text.split(/(?<=[.?!])\s+/);
  return parts.filter(Boolean);
}

/**
 * Find the best (smallest) font size that fits the given HTML content in a card.
 * Returns null if the content already fits at the full fontSize.
 * Returns the fontSize (floored) if a smaller size is needed and it's >= fontSizeMin.
 */
export function findBestFontSizeForContent(
  html: string,
  settings: CardSettings
): number | null {
  const { availableWidth, availableHeight } = getCardDimensions(settings);
  const lineHeight = LINE_HEIGHT_VALUES[settings.spacing.lineHeight];
  const paragraphGap = PARAGRAPH_GAP_VALUES[settings.spacing.paragraphGap];

  const fullHeight = measureContentHeight(
    html, availableWidth, settings.fontSize, lineHeight, paragraphGap, settings.fonts.body
  );
  if (fullHeight <= availableHeight) return null; // Fits at full size

  // Binary search for the smallest fontSize that fits
  let lo = settings.fontSizeMin;
  let hi = settings.fontSize;
  let best: number | null = null;

  while (hi - lo >= 0.5) {
    const mid = (lo + hi) / 2;
    const h = measureContentHeight(
      html, availableWidth, mid, lineHeight, paragraphGap, settings.fonts.body
    );
    if (h <= availableHeight) {
      best = mid;
      lo = mid; // Try a larger font size
    } else {
      hi = mid; // Need a smaller font size
    }
  }

  return best !== null ? Math.floor(best) : settings.fontSizeMin;
}

/**
 * Auto-paginate a list of markdown blocks into slides that fit the card height.
 * Font size is auto-shrunk to fontSizeMin before creating new slides.
 * If a single paragraph exceeds the card height even at fontSizeMin, it is split at sentence boundaries.
 */
function paginateBlocks(
  blocks: string[],
  settings: CardSettings
): SlideData[] {
  if (blocks.length === 0) {
    return [{ id: crypto.randomUUID(), content: "" }];
  }

  const { availableWidth, availableHeight } = getCardDimensions(settings);
  const lineHeight = LINE_HEIGHT_VALUES[settings.spacing.lineHeight];
  const paragraphGap = PARAGRAPH_GAP_VALUES[settings.spacing.paragraphGap];

  const slides: SlideData[] = [];
  let currentSlideBlocks: string[] = [];

  const measureBlocks = (testBlocks: string[], fontSize: number = settings.fontSize): number => {
    const testHtml = markdownToHtml(testBlocks.join("\n\n"));
    return measureContentHeight(
      testHtml,
      availableWidth,
      fontSize,
      lineHeight,
      paragraphGap,
      settings.fonts.body
    );
  };

  const flushSlide = () => {
    if (currentSlideBlocks.length > 0) {
      slides.push({
        id: crypto.randomUUID(),
        content: markdownToHtml(currentSlideBlocks.join("\n\n")),
      });
      currentSlideBlocks = [];
    }
  };

  for (const block of blocks) {
    const testBlocks = [...currentSlideBlocks, block];
    const measuredHeight = measureBlocks(testBlocks);

    if (measuredHeight > availableHeight && currentSlideBlocks.length > 0) {
      // Adding this block causes overflow — flush current slide first
      flushSlide();

      // Now check if this block alone fits in an empty card
      const soloHeight = measureBlocks([block]);
      if (soloHeight > availableHeight) {
        // Block too tall for a single card — split at sentence boundaries
        const sentences = splitIntoSentences(block);
        let sentenceBuffer: string[] = [];

        for (const sentence of sentences) {
          const testSentences = [...sentenceBuffer, sentence];
          const testBlock = testSentences.join(" ");
          const h = measureBlocks([testBlock]);

          if (h > availableHeight && sentenceBuffer.length > 0) {
            // Flush current sentences as a card
            currentSlideBlocks.push(sentenceBuffer.join(" "));
            flushSlide();
            sentenceBuffer = [sentence];
          } else {
            sentenceBuffer.push(sentence);
          }
        }
        // Remaining sentences become the start of the next card
        if (sentenceBuffer.length > 0) {
          currentSlideBlocks.push(sentenceBuffer.join(" "));
        }
      } else {
        // Block fits alone — start a new slide with it
        currentSlideBlocks.push(block);
      }
    } else if (measuredHeight > availableHeight && currentSlideBlocks.length === 0) {
      // Single block in empty slide that overflows — split at sentences
      const sentences = splitIntoSentences(block);
      let sentenceBuffer: string[] = [];

      for (const sentence of sentences) {
        const testSentences = [...sentenceBuffer, sentence];
        const testBlock = testSentences.join(" ");
        const h = measureBlocks([testBlock]);

        if (h > availableHeight && sentenceBuffer.length > 0) {
          currentSlideBlocks.push(sentenceBuffer.join(" "));
          flushSlide();
          sentenceBuffer = [sentence];
        } else {
          sentenceBuffer.push(sentence);
        }
      }
      if (sentenceBuffer.length > 0) {
        currentSlideBlocks.push(sentenceBuffer.join(" "));
      }
    } else {
      // Fits — add to current slide
      currentSlideBlocks.push(block);
    }
  }

  flushSlide();

  if (slides.length === 0) {
    slides.push({ id: crypto.randomUUID(), content: "" });
  }

  // Auto-shrink: per ogni slide, se overflowa a fontSize pieno, trovare il fontSize minimo
  // ponytail: binary search inlineato invece di funzione separata
  for (const slide of slides) {
    const htmlHeight = measureContentHeight(
      slide.content,
      availableWidth,
      settings.fontSize,
      lineHeight,
      paragraphGap,
      settings.fonts.body
    );

    if (htmlHeight <= availableHeight) continue; // Fit a fontSize pieno

    // Binary search per trovare il fontSize minimo che fa entrare il contenuto
    let lo = settings.fontSizeMin;
    let hi = settings.fontSize;
    let bestFontSize: number | null = null;

    while (hi - lo >= 0.5) {
      const mid = (lo + hi) / 2;
      const h = measureContentHeight(
        slide.content,
        availableWidth,
        mid,
        lineHeight,
        paragraphGap,
        settings.fonts.body
      );

      if (h <= availableHeight) {
        bestFontSize = mid;
        lo = mid; // Prova un fontSize più grande
      } else {
        hi = mid; // Serve un fontSize più piccolo
      }
    }

    if (bestFontSize !== null && bestFontSize >= settings.fontSizeMin) {
      slide.overrides = { ...slide.overrides, fontSize: Math.floor(bestFontSize) };
    } else {
      // Anche fontSizeMin non basta — splittare a frasi
      const md = htmlToMarkdown(slide.content);
      const sentences = splitIntoSentences(md);
      if (sentences.length > 1) {
        const newSlides: SlideData[] = [];
        let buffer: string[] = [];

        for (const sentence of sentences) {
          const testBlock = [...buffer, sentence].join(" ");
          const h = measureContentHeight(
            markdownToHtml(testBlock),
            availableWidth,
            settings.fontSizeMin,
            lineHeight,
            paragraphGap,
            settings.fonts.body
          );

          if (h > availableHeight && buffer.length > 0) {
            newSlides.push({
              id: crypto.randomUUID(),
              content: markdownToHtml(buffer.join(" ")),
            });
            buffer = [sentence];
          } else {
            buffer.push(sentence);
          }
        }
        if (buffer.length > 0) {
          newSlides.push({
            id: crypto.randomUUID(),
            content: markdownToHtml(buffer.join(" ")),
          });
        }

        // Sostituire la slide originale con quelle splittate
        const idx = slides.indexOf(slide);
        slides.splice(idx, 1, ...newSlides);
      }
      // Se è una sola frase e non entra, lasciamo in overflow (segnalato visivamente)
    }
  }

  return slides;
}

/**
 * Build a card document from editor HTML.
 *
 * Strategy:
 * 1. Convert HTML → markdown
 * 2. Split on `---` (hard breaks placed by the user) → sections
 * 3. Within each section, auto-paginate by overflow (auto-shrink font before splitting)
 */
export function buildCardDocumentFromHtmlByParagraphs(
  html: string,
  settings: CardSettings = DEFAULT_CARD_SETTINGS
): CardDocument {
  const md = htmlToMarkdown(html);
  const normalized = md.replace(/\r\n/g, "\n").trim();

  if (!normalized) {
    return {
      settings,
      slides: [{ id: crypto.randomUUID(), content: html }],
    };
  }

  // Step 1: Split on --- (hard breaks) → sections
  const sections = normalized.split(/\n---\n/);

  const allSlides: SlideData[] = [];

  for (const section of sections) {
    // Step 2: Split each section into paragraph blocks
    const blocks = splitMarkdownIntoParagraphBlocks(section);
    // Step 3: Auto-paginate each section independently
    const sectionSlides = paginateBlocks(blocks, settings);
    allSlides.push(...sectionSlides);
  }

  if (allSlides.length === 0) {
    allSlides.push({ id: crypto.randomUUID(), content: "" });
  }

  return { settings, slides: allSlides };
}

/**
 * Re-paginate existing slides with new settings.
 *
 * Merges all slide content back into a single HTML stream,
 * then re-runs the full pagination with the new settings.
 * Used when fontSize, spacing, margins, or aspectRatio change.
 */
export function repaginateSlides(
  slides: SlideData[],
  settings: CardSettings
): SlideData[] {
  // Reunify all slide content into a single markdown string,
  // preserving --- between slides that were originally hard-break separated.
  // Since we can't distinguish hard-break from auto-break after the fact,
  // we merge everything and re-paginate purely by overflow.
  const combinedHtml = slides.map((s) => s.content).join("");
  const doc = buildCardDocumentFromHtmlByParagraphs(combinedHtml, settings);
  return doc.slides;
}

// --- Quick detection ---

export function isCardModeDocument(raw: string): boolean {
  const normalized = raw.replace(/\r\n/g, "\n");
  // Check for frontmatter containing cardMode: true
  const fmMatch = normalized.match(/^---\n([\s\S]*?)\n---/);
  if (!fmMatch) return false;
  return /cardMode:\s*true/.test(fmMatch[1]!);
}

/**
 * Adjusts the font size override of each slide individually to fit the new layout settings,
 * preserving slide boundaries and user-defined card structure.
 */
export function adjustSlidesFontSizeForLayout(
  slides: SlideData[],
  settings: CardSettings
): SlideData[] {
  return slides.map((slide) => {
    const bestFontSize = findBestFontSizeForContent(slide.content, settings);
    const newOverrides = bestFontSize !== null
      ? { ...slide.overrides, fontSize: bestFontSize }
      : (() => {
          const { fontSize: _, ...rest } = slide.overrides ?? {};
          return Object.keys(rest).length > 0 ? rest : undefined;
        })();
    return { ...slide, overrides: newOverrides };
  });
}
