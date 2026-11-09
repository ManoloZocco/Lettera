/**
 * framer-motion, the way the app uses it: import `motion` and friends from
 * here, never from "framer-motion" directly (ESLint enforces it).
 *
 * `motion` is framer's lightweight `m` component (~20 KB). The animation,
 * gesture and drag code (~100 KB) is not in the startup bundle: main.tsx
 * loads it right after start through `<LazyMotion>`, from ./motion-features.
 * Until it arrives a component shows its `initial` state, and animates as
 * soon as it lands, a few milliseconds later.
 */
export { m as motion, AnimatePresence, LazyMotion, MotionConfig, useMotionValue, useReducedMotion } from "framer-motion";

export const loadMotionFeatures = () => import("./motion-features").then((mod) => mod.default);
