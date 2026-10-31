import '@testing-library/jest-dom';

// jsdom has no layout. ProseMirror measures the selection to scroll it into
// view (TipTap's autofocus does this on the next animation frame), so ranges
// get an empty measurement instead of throwing an unhandled error.
Range.prototype.getClientRects ??= () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect ??= () => new DOMRect();
