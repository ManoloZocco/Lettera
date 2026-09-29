import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => {
  class Channel<T> {
    onmessage: (message: T) => void = () => {};
  }
  return { Channel, invoke: vi.fn() };
});
vi.mock("@tauri-apps/plugin-process", () => ({ relaunch: vi.fn() }));

import { invoke } from "@tauri-apps/api/core";
import { relaunch } from "@tauri-apps/plugin-process";
import i18n from "@/i18n";
import {
  describeUpdateProgress,
  installUpdate,
  updateProgressFraction,
  type UpdateProgress,
} from "./updater";

const mockInvoke = vi.mocked(invoke);
const mockRelaunch = vi.mocked(relaunch);

const MB = 1_048_576;

/** Makes the native command replay `events` on the channel it was handed. */
function nativeInstallEmits(events: UpdateProgress[], result: string | null) {
  mockInvoke.mockImplementation(async (_cmd, args) => {
    const channel = (args as { onEvent: { onmessage: (e: UpdateProgress) => void } }).onEvent;
    for (const event of events) channel.onmessage(event);
    return result;
  });
}

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage("it");
});

describe("updateProgressFraction", () => {
  it("measures a download with a known length", () => {
    expect(
      updateProgressFraction({ type: "downloading", version: "1.0.0", downloaded: 5 * MB, total: 20 * MB }),
    ).toBe(0.25);
  });

  it("has nothing to measure without a length or outside the download", () => {
    expect(
      updateProgressFraction({ type: "downloading", version: "1.0.0", downloaded: MB, total: null }),
    ).toBeNull();
    expect(updateProgressFraction({ type: "installing", version: "1.0.0" })).toBeNull();
  });
});

describe("describeUpdateProgress", () => {
  it("says how much of the download is done", () => {
    expect(
      describeUpdateProgress({
        type: "downloading",
        version: "0.2.31",
        downloaded: 4.5 * MB,
        total: 18 * MB,
      }),
    ).toBe("Scarico Lettera 0.2.31: 25% (4,5 di 18,0 MB)");
  });

  it("falls back to the size when the server sends no length", () => {
    expect(
      describeUpdateProgress({ type: "downloading", version: "0.2.31", downloaded: 3 * MB, total: null }),
    ).toBe("Scarico Lettera 0.2.31: 3,0 MB");
  });

  it("names the install and restart steps", () => {
    expect(describeUpdateProgress({ type: "installing", version: "0.2.31" })).toBe(
      "Installo Lettera 0.2.31…",
    );
    expect(describeUpdateProgress({ type: "restarting", version: "0.2.31" })).toBe(
      "Riavvio Lettera…",
    );
  });
});

describe("installUpdate", () => {
  it("forwards native progress, then restarts", async () => {
    const native: UpdateProgress[] = [
      { type: "checking" },
      { type: "downloading", version: "0.2.31", downloaded: MB, total: 2 * MB },
      { type: "installing", version: "0.2.31" },
    ];
    nativeInstallEmits(native, "0.2.31");
    const seen: UpdateProgress[] = [];

    await expect(installUpdate("stable", (p) => seen.push(p))).resolves.toBe("0.2.31");

    expect(mockInvoke).toHaveBeenCalledWith(
      "check_and_install_channel_update",
      expect.objectContaining({ channel: "stable" }),
    );
    expect(seen).toEqual([...native, { type: "restarting", version: "0.2.31" }]);
    expect(mockRelaunch).toHaveBeenCalledOnce();
  });

  it("does not restart when there is nothing to install", async () => {
    nativeInstallEmits([{ type: "checking" }], null);

    await expect(installUpdate("stable", () => {})).resolves.toBeNull();
    expect(mockRelaunch).not.toHaveBeenCalled();
  });

  it("lets a failed download reach the caller", async () => {
    mockInvoke.mockRejectedValue("Update install failed: connection reset");

    await expect(installUpdate("stable", () => {})).rejects.toBe(
      "Update install failed: connection reset",
    );
    expect(mockRelaunch).not.toHaveBeenCalled();
  });
});
