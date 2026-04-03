import { parse, stringify } from "yaml";
import { markdownToHtml, htmlToMarkdown } from "@/lib/markdown";
import {
  CardDocument,
  CardSettings,
  SlideData,
  SlideOverrides,
  DEFAULT_CARD_SETTINGS,
} from "./types";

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

// --- Smart transition (one card per markdown paragraph) ---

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
 */
function measureContentHeight(
  html: string, 
  width: number, 
  fontSize: number, 
  lineHeight: number, 
  paragraphGap: number,
  fontFamily: string
): number {
  if (typeof document === "undefined") return 0;

  const container = document.createElement("div");
  container.style.position = "absolute";
  container.style.visibility = "hidden";
  container.style.width = `${width}px`;
  container.style.fontSize = `${fontSize}px`;
  container.style.lineHeight = String(lineHeight);
  container.style.fontFamily = fontFamily;
  container.style.paddingBottom = "0"; // Match card slide
  container.style.boxSizing = "border-box";
  container.innerHTML = html;

  // Apply paragraph gap
  const paragraphs = container.querySelectorAll("p");
  paragraphs.forEach((p, i) => {
    if (i > 0) p.style.marginTop = `${paragraphGap}px`;
  });

  document.body.appendChild(container);
  const height = container.offsetHeight;
  document.body.removeChild(container);
  return height;
}

/**
 * Build a card document from editor HTML: groups paragraphs into slides until they overflow the card height.
 */
export function buildCardDocumentFromHtmlByParagraphs(html: string, settings: CardSettings = DEFAULT_CARD_SETTINGS): CardDocument {
  const md = htmlToMarkdown(html);
  const blocks = splitMarkdownIntoParagraphBlocks(md);

  if (blocks.length === 0) {
    return {
      settings,
      slides: [{ id: crypto.randomUUID(), content: html }],
    };
  }

  const { width, height: cardHeight } = ASPECT_RATIO_SIZES[settings.aspectRatio];
  const availableWidth = width - settings.safeMargins.left - settings.safeMargins.right;
  const availableHeight = cardHeight - settings.safeMargins.top - settings.safeMargins.bottom;

  // Spacing values
  const lineHeight = LINE_HEIGHT_VALUES[settings.spacing.lineHeight];
  const paragraphGap = PARAGRAPH_GAP_VALUES[settings.spacing.paragraphGap];

  const slides: SlideData[] = [];
  let currentSlideBlocks: string[] = [];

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
    const testHtml = markdownToHtml(testBlocks.join("\n\n"));
    const measuredHeight = measureContentHeight(
      testHtml,
      availableWidth,
      settings.fontSize,
      lineHeight,
      paragraphGap,
      settings.fonts.body
    );

    if (measuredHeight > availableHeight && currentSlideBlocks.length > 0) {
      // Current block makes it overflow, flush previous and start new slide with current block
      flushSlide();
      currentSlideBlocks.push(block);
    } else {
      currentSlideBlocks.push(block);
    }
  }

  flushSlide();

  // If even after flushing, a slide is empty (should not happen), add a default one
  if (slides.length === 0) {
    slides.push({ id: crypto.randomUUID(), content: "" });
  }

  return { settings, slides };
}

import { ASPECT_RATIO_SIZES, LINE_HEIGHT_VALUES, PARAGRAPH_GAP_VALUES } from "./types";

// --- Quick detection ---

export function isCardModeDocument(raw: string): boolean {
  const normalized = raw.replace(/\r\n/g, "\n");
  // Check for frontmatter containing cardMode: true
  const fmMatch = normalized.match(/^---\n([\s\S]*?)\n---/);
  if (!fmMatch) return false;
  return /cardMode:\s*true/.test(fmMatch[1]!);
}
