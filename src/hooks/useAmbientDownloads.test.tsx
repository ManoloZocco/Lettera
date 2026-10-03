import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";

vi.mock("@tauri-apps/api/core", () => {
  class Channel<T> {
    onmessage: (message: T) => void = () => {};
  }
  return { Channel, invoke: vi.fn() };
});

import { invoke } from "@tauri-apps/api/core";
import { useAmbientDownloads, type AmbientDownloads } from "./useAmbientDownloads";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Pending = { resolve: () => void; reject: (e: unknown) => void; channel: { onmessage: (m: unknown) => void } };

let downloads: Map<string, Pending>;
let root: Root;
let latest: AmbientDownloads | null = null;
const api = () => latest!;

/** Hands the hook's latest value to the test after every render. */
function Probe({ onValue }: { onValue: (value: AmbientDownloads) => void }) {
  const downloads = useAmbientDownloads();
  useEffect(() => {
    onValue(downloads);
  });
  return null;
}

beforeEach(async () => {
  downloads = new Map();
  vi.mocked(invoke).mockImplementation(((cmd: string, args?: Record<string, unknown>) => {
    if (cmd === "ambient_downloaded") return Promise.resolve(["rain-countryside"]);
    if (cmd === "ambient_download") {
      return new Promise<void>((resolve, reject) => {
        downloads.set(args!.id as string, {
          resolve,
          reject,
          channel: args!.onProgress as Pending["channel"],
        });
      });
    }
    return Promise.reject(new Error(`unexpected ${cmd}`));
  }) as typeof invoke);
  root = createRoot(document.createElement("div"));
  await act(async () => root.render(
      <Probe
        onValue={(v) => {
          latest = v;
        }}
      />,
    ));
});

afterEach(() => act(() => root.unmount()));

describe("useAmbientDownloads", () => {
  it("applies at once a noise or a sound already downloaded", () => {
    const apply = vi.fn();
    act(() => api().ensure("brownnoise", apply));
    act(() => api().ensure("rain-countryside", apply));
    expect(apply).toHaveBeenCalledTimes(2);
    expect(downloads.size).toBe(0);
  });

  it("downloads first, showing progress, then applies", async () => {
    const apply = vi.fn();
    act(() => api().ensure("cafe-tokyo", apply));
    expect(apply).not.toHaveBeenCalled();
    expect(api().progress["cafe-tokyo"]).toBe(0);
    act(() => downloads.get("cafe-tokyo")!.channel.onmessage({ downloaded: 50, total: 200 }));
    expect(api().progress["cafe-tokyo"]).toBe(0.25);
    await act(async () => downloads.get("cafe-tokyo")!.resolve());
    expect(apply).toHaveBeenCalledOnce();
    expect(api().downloaded.has("cafe-tokyo")).toBe(true);
    expect(api().progress["cafe-tokyo"]).toBeUndefined();
  });

  it("records a failed download and does not apply it", async () => {
    const apply = vi.fn();
    vi.spyOn(console, "error").mockImplementation(() => {});
    act(() => api().ensure("waves-baltic", apply));
    await act(async () => downloads.get("waves-baltic")!.reject("offline"));
    expect(apply).not.toHaveBeenCalled();
    expect(api().failed.has("waves-baltic")).toBe(true);
  });

  it("forgets a download overtaken by another choice on the same channel", async () => {
    const first = vi.fn();
    const second = vi.fn();
    act(() => api().ensure("storm-balcony", first));
    act(() => api().ensure("storm-distant", second));
    await act(async () => downloads.get("storm-balcony")!.resolve());
    await act(async () => downloads.get("storm-distant")!.resolve());
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledOnce();
  });

  it("retries a failed download when asked again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    act(() => api().ensure("stream-forest", vi.fn()));
    await act(async () => downloads.get("stream-forest")!.reject("offline"));
    const apply = vi.fn();
    act(() => api().ensure("stream-forest", apply));
    expect(api().failed.has("stream-forest")).toBe(false);
    await act(async () => downloads.get("stream-forest")!.resolve());
    expect(apply).toHaveBeenCalledOnce();
  });
});
