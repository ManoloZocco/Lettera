import { useEffect, useState } from "react";
import type { Transition } from "framer-motion";

/**
 * Tracks the user's `prefers-reduced-motion` media query.
 *
 * Returns `true` when the OS-level "reduce motion" setting is enabled.
 * Updates reactively if the preference changes at runtime.
 *
 * Note: For Framer Motion specifically, prefer wrapping the app in
 * `<MotionConfig reducedMotion="user">` over consuming this hook per-component.
 * This hook is useful for non-Framer cases (imperative animations, CSS-in-JS,
 * or guarded `requestAnimationFrame` loops).
 */
export function usePrefersReducedMotion(): boolean {
  const [prefers, setPrefers] = useState<boolean>(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e: MediaQueryListEvent) => setPrefers(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return prefers;
}

/**
 * Returns a Framer Motion `Transition` with duration zeroed out when the user
 * prefers reduced motion; otherwise returns `base` unchanged.
 */
export function motionTransition(
  prefersReduced: boolean,
  base: Transition,
): Transition {
  if (prefersReduced) return { duration: 0 };
  return base;
}
