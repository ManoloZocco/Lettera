/**
 * Registers all of framer-motion's features right away, for the places that
 * render the app's components without the app's root and its <LazyMotion>:
 * the tests and the design-system bundle (.design-sync/entry.ts).
 *
 * framer keeps loaded features in one global registry, which the lightweight
 * `m` components read; creating any full `motion` component fills it. The app
 * itself never imports this file: it loads the features after startup.
 */
import { motion } from "framer-motion";

void motion.div;
