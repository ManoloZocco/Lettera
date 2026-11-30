import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AfterWriteReady } from "@/components/AfterWriteReady";
import {
  isWriteReady,
  markWriteReady,
  onWriteReady,
  resetWriteReadyForTests,
} from "./write-ready";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("write-ready", () => {
  beforeEach(() => resetWriteReadyForTests());

  it("runs what waits for it once, when the first view is ready to write", () => {
    const cb = vi.fn();
    onWriteReady(cb);
    expect(cb).not.toHaveBeenCalled();
    markWriteReady();
    markWriteReady();
    expect(cb).toHaveBeenCalledTimes(1);
    expect(isWriteReady()).toBe(true);
  });

  it("runs straight away what arrives after", () => {
    markWriteReady();
    const cb = vi.fn();
    onWriteReady(cb);
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it("lets a waiter step back before it happens", () => {
    const cb = vi.fn();
    const cancel = onWriteReady(cb);
    cancel();
    markWriteReady();
    expect(cb).not.toHaveBeenCalled();
  });
});

describe("AfterWriteReady", () => {
  let root: Root | null = null;
  let host: HTMLDivElement;

  beforeEach(() => {
    resetWriteReadyForTests();
    host = document.createElement("div");
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root?.unmount());
    root = null;
  });

  it("mounts its children only once the editor can take keys", () => {
    act(() => root!.render(<AfterWriteReady><span data-testid="late" /></AfterWriteReady>));
    expect(host.querySelector("[data-testid=late]")).toBeNull();

    act(() => markWriteReady());
    expect(host.querySelector("[data-testid=late]")).not.toBeNull();
  });
});
