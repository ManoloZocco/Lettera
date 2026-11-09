import '@testing-library/jest-dom';

// jsdom has no layout. ProseMirror measures the selection to scroll it into
// view (TipTap's autofocus does this on the next animation frame), so ranges
// get an empty measurement instead of throwing an unhandled error.
Range.prototype.getClientRects ??= () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect ??= () => new DOMRect();

// Components render without the app's <LazyMotion> root in tests: register
// framer's features up front, so animations and exits run as in the app.
import '@/lib/motion-preload';
