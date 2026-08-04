import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import type { RefObject } from "react";

export interface AutoFitResult {
  /** Font size (reference px) to render the body text with. */
  fontSize: number;
  /** True when the content overflows even at the minimum font size. */
  isOverflowing: boolean;
}

/**
 * True when the text spills out of its zone. The body can be clipped either by
 * the zone itself (rich-text editor: the ProseMirror node grows past it) or by
 * the `.tiptap` node when it is the flex item that gets stretched (static
 * renders), so both are checked.
 */
function overflowsZone(el: HTMLElement): boolean {
  if (el.scrollHeight > el.clientHeight + 1) return true; // 1px sub-pixel tolerance
  const inner = el.querySelector<HTMLElement>(".tiptap");
  return !!inner && inner.scrollHeight > inner.clientHeight + 1;
}

/**
 * Shrinks the body text so it stays inside the card's safe area.
 *
 * The measurement is done on the live element — not on a simulated copy — so
 * it accounts for the real fonts, the header/footer strips and the safe
 * margins currently applied. The text zone has a fixed height (it is the
 * flexible row of the card), therefore changing the font size never changes
 * the available space and the binary search below always converges.
 *
 * The search returns the *largest* size in `[minFontSize, baseFontSize]` that
 * fits: the text is shrunk by the smallest amount that avoids the overflow.
 * If not even `minFontSize` fits, the text stays at the minimum and the
 * overflow is reported so the UI can offer to redistribute the content.
 */
export function useAutoFitFontSize(
  ref: RefObject<HTMLElement | null>,
  baseFontSize: number,
  minFontSize: number,
  /** Changes whenever something that affects the layout changes. */
  signature: string,
  /** Size to render with until the first measurement lands (avoids a flash). */
  initialFontSize?: number,
): AutoFitResult {
  const [result, setResult] = useState<AutoFitResult>({
    fontSize: initialFontSize ?? baseFontSize,
    isOverflowing: false,
  });

  const fit = useCallback(() => {
    const el = ref.current;
    if (!el) return;

    if (el.clientHeight <= 0) return; // Not laid out yet — a later pass handles it

    const min = Math.max(1, Math.min(minFontSize, baseFontSize));

    const fits = (size: number) => {
      el.style.setProperty("--card-font-size", String(size));
      return !overflowsZone(el);
    };

    let fontSize: number;
    let isOverflowing = false;

    if (fits(baseFontSize)) {
      fontSize = baseFontSize;
    } else if (!fits(min)) {
      fontSize = min;
      isOverflowing = true;
    } else {
      let lo = min; // always fits
      let hi = baseFontSize; // never fits
      while (hi - lo > 0.25) {
        const mid = (lo + hi) / 2;
        if (fits(mid)) lo = mid;
        else hi = mid;
      }
      // Snap to half pixels for a stable, non-jittery result.
      fontSize = Math.max(min, Math.floor(lo * 2) / 2);
    }

    // Hand the property back to React's rendered value.
    el.style.setProperty("--card-font-size", String(fontSize));

    setResult((prev) =>
      prev.fontSize === fontSize && prev.isOverflowing === isOverflowing
        ? prev
        : { fontSize, isOverflowing },
    );
  }, [ref, baseFontSize, minFontSize]);

  // Re-fit whenever content or layout settings change (debounced so typing
  // does not trigger a measurement on every keystroke).
  useLayoutEffect(() => {
    const raf = requestAnimationFrame(fit);
    const timer = setTimeout(fit, 90);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [fit, signature]);

  // Web fonts change text metrics after the first paint.
  useEffect(() => {
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    if (!fonts?.ready) return;
    let cancelled = false;
    fonts.ready.then(() => {
      if (!cancelled) fit();
    });
    return () => {
      cancelled = true;
    };
  }, [fit]);

  // The card is fluid (editor pane, panorama, presenter deck): re-fit when its
  // box changes. Font size does not affect the box, so this cannot loop.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => fit());
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, fit]);

  return result;
}
