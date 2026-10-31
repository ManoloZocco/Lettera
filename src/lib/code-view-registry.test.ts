import { describe, it, expect, vi, afterEach } from "vitest";
import { onCodeTextChange, notifyCodeTextChange, onCodeScroll, notifyCodeScroll } from "./code-view-registry";

// Each test uses its own tab id: the listener table is module-level state.
let seq = 0;
const freshId = () => `tab-${++seq}`;

describe("onCodeTextChange / notifyCodeTextChange", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("calls a listener of that tab, with no arguments: the listener reads the text itself", () => {
    const id = freshId();
    const listener = vi.fn();
    const off = onCodeTextChange(id, listener);
    notifyCodeTextChange(id);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith();
    off();
  });

  it("does not call listeners of other tabs", () => {
    const id = freshId();
    const other = freshId();
    const listener = vi.fn();
    const off = onCodeTextChange(other, listener);
    notifyCodeTextChange(id);
    expect(listener).not.toHaveBeenCalled();
    off();
  });

  it("calls every listener of the same tab once per notification", () => {
    const id = freshId();
    const a = vi.fn();
    const b = vi.fn();
    const offA = onCodeTextChange(id, a);
    const offB = onCodeTextChange(id, b);
    notifyCodeTextChange(id);
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
    offA();
    offB();
  });

  it("does nothing when nobody listens to the tab", () => {
    expect(() => notifyCodeTextChange(freshId())).not.toThrow();
  });

  it("does not call a listener after it has been removed", () => {
    const id = freshId();
    const listener = vi.fn();
    const off = onCodeTextChange(id, listener);
    off();
    notifyCodeTextChange(id);
    expect(listener).not.toHaveBeenCalled();
  });

  it("the unsubscribe function removes only its own listener", () => {
    const id = freshId();
    const kept = vi.fn();
    const removed = vi.fn();
    const offKept = onCodeTextChange(id, kept);
    const offRemoved = onCodeTextChange(id, removed);
    offRemoved();
    notifyCodeTextChange(id);
    expect(kept).toHaveBeenCalledTimes(1);
    expect(removed).not.toHaveBeenCalled();
    offKept();
  });

  it("calling unsubscribe twice is harmless", () => {
    const id = freshId();
    const kept = vi.fn();
    const offKept = onCodeTextChange(id, kept);
    const off = onCodeTextChange(id, () => {});
    off();
    expect(() => off()).not.toThrow();
    notifyCodeTextChange(id);
    expect(kept).toHaveBeenCalledTimes(1);
    offKept();
  });

  it("a listener that throws does not stop the others", () => {
    const id = freshId();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const before = vi.fn();
    const after = vi.fn();
    const offBefore = onCodeTextChange(id, before);
    const offThrows = onCodeTextChange(id, () => {
      throw new Error("boom");
    });
    const offAfter = onCodeTextChange(id, after);
    expect(() => notifyCodeTextChange(id)).not.toThrow();
    expect(before).toHaveBeenCalledTimes(1);
    expect(after).toHaveBeenCalledTimes(1);
    offBefore();
    offThrows();
    offAfter();
  });
});

describe("onCodeScroll / notifyCodeScroll", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("delivers the first visible line and the line count to a listener of that tab", () => {
    const id = freshId();
    const listener = vi.fn();
    const off = onCodeScroll(id, listener);
    notifyCodeScroll(id, 12, 300);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(12, 300);
    off();
  });

  it("does not deliver to listeners of other tabs", () => {
    const id = freshId();
    const other = freshId();
    const listener = vi.fn();
    const off = onCodeScroll(other, listener);
    notifyCodeScroll(id, 1, 10);
    expect(listener).not.toHaveBeenCalled();
    off();
  });

  it("does not deliver text changes to scroll listeners, nor scrolls to text listeners", () => {
    const id = freshId();
    const scrolled = vi.fn();
    const changed = vi.fn();
    const offScroll = onCodeScroll(id, scrolled);
    const offText = onCodeTextChange(id, changed);
    notifyCodeTextChange(id);
    expect(scrolled).not.toHaveBeenCalled();
    notifyCodeScroll(id, 3, 4);
    expect(changed).toHaveBeenCalledTimes(1);
    expect(changed).toHaveBeenCalledWith();
    offScroll();
    offText();
  });

  it("delivers to every listener of the tab", () => {
    const id = freshId();
    const a = vi.fn();
    const b = vi.fn();
    const offA = onCodeScroll(id, a);
    const offB = onCodeScroll(id, b);
    notifyCodeScroll(id, 5, 50);
    expect(a).toHaveBeenCalledWith(5, 50);
    expect(b).toHaveBeenCalledWith(5, 50);
    offA();
    offB();
  });

  it("does nothing when nobody listens to the tab", () => {
    expect(() => notifyCodeScroll(freshId(), 1, 1)).not.toThrow();
  });

  it("the unsubscribe function removes only its own listener, and calling it twice is harmless", () => {
    const id = freshId();
    const kept = vi.fn();
    const removed = vi.fn();
    const offKept = onCodeScroll(id, kept);
    const offRemoved = onCodeScroll(id, removed);
    offRemoved();
    expect(() => offRemoved()).not.toThrow();
    notifyCodeScroll(id, 2, 20);
    expect(kept).toHaveBeenCalledWith(2, 20);
    expect(removed).not.toHaveBeenCalled();
    offKept();
  });

  it("a listener that throws does not stop the others", () => {
    const id = freshId();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const before = vi.fn();
    const after = vi.fn();
    const offBefore = onCodeScroll(id, before);
    const offThrows = onCodeScroll(id, () => {
      throw new Error("boom");
    });
    const offAfter = onCodeScroll(id, after);
    expect(() => notifyCodeScroll(id, 7, 70)).not.toThrow();
    expect(before).toHaveBeenCalledWith(7, 70);
    expect(after).toHaveBeenCalledWith(7, 70);
    offBefore();
    offThrows();
    offAfter();
  });
});
