import { useCallback, useEffect, useRef, useState } from "react";

interface AutoFitOptions {
  maxFontSize: number;
  minFontSize: number;
  /** Debounce delay in ms before running binary search. Default: 150 */
  debounceMs?: number;
}

interface AutoFitResult {
  /** The calculated font size that fits the container without overflow */
  currentFontSize: number;
  /** True when text overflows even at minFontSize */
  isOverflowing: boolean;
  /** Call this after content changes to trigger a recalculation */
  recalculate: () => void;
}

/**
 * Auto-shrinks font size to fit content within a container using binary search.
 *
 * IMPORTANT: The parent component MUST apply `currentFontSize` as
 * `style={{ fontSize: currentFontSize + 'px' }}` on the same element
 * referenced by `containerRef`. Without this, the DOM will not reflect
 * the calculated size after React re-renders.
 *
 * The `containerRef` must point to the text zone element (`.card-zone-text`)
 * which has `overflow: hidden` and a fixed height determined by the card's
 * aspect ratio minus margins/header/footer.
 */
export function useAutoFitFont(
  containerRef: React.RefObject<HTMLElement | null>,
  options: AutoFitOptions
): AutoFitResult {
  const { maxFontSize, minFontSize, debounceMs = 150 } = options;

  const [currentFontSize, setCurrentFontSize] = useState(maxFontSize);
  const [isOverflowing, setIsOverflowing] = useState(false);

  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);

  const runBinarySearch = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;

    // Cancel any pending rAF
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }

    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;

      const el = containerRef.current;
      if (!el) return;

      let lo = minFontSize;
      let hi = maxFontSize;
      let bestFit = minFontSize;

      // Binary search: ~10 iterations for 0.5px precision
      while (hi - lo > 0.5) {
        const mid = (lo + hi) / 2;
        el.style.fontSize = `${mid}px`;

        // Check overflow
        // We compare scrollHeight (content) vs clientHeight (fixed box).
        // If scrollHeight > clientHeight, it's overflowing.
        if (el.scrollHeight <= el.clientHeight) {
          // Fits — try larger
          bestFit = mid;
          lo = mid;
        } else {
          // Overflows — try smaller
          hi = mid;
        }
      }

      // Apply final best fit
      el.style.fontSize = `${bestFit}px`;

      // Check if even minFontSize overflows
      const overflowing = bestFit <= minFontSize && el.scrollHeight > el.clientHeight;

      setCurrentFontSize(bestFit);
      setIsOverflowing(overflowing);
    });
  }, [containerRef, maxFontSize, minFontSize]);

  const recalculate = useCallback(() => {
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current);
    }

    timeoutRef.current = setTimeout(() => {
      timeoutRef.current = null;
      runBinarySearch();
    }, debounceMs);
  }, [runBinarySearch, debounceMs]);

  // Run once on mount
  useEffect(() => {
    recalculate();
  }, [recalculate]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) {
        clearTimeout(timeoutRef.current);
      }
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  return { currentFontSize, isOverflowing, recalculate };
}
