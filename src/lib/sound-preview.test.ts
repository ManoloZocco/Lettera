import { beforeEach, describe, expect, it, vi } from "vitest";

const audio = vi.hoisted(() => ({
  setTypingVolume: vi.fn(),
  loadTypingSound: vi.fn(() => Promise.resolve()),
  playTyping: vi.fn(),
}));
vi.mock("@/lib/audio", () => ({ audioManager: audio }));

const events = vi.hoisted(() => ({
  emitTo: vi.fn((..._args: unknown[]) => Promise.resolve()),
  listen: vi.fn((..._args: unknown[]) => Promise.resolve(() => {})),
}));
vi.mock("@tauri-apps/api/event", () => events);

import { listenForSoundPreviews, previewTypingSound, SOUND_PREVIEW_EVENT } from "./sound-preview";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("previewTypingSound", () => {
  it("asks the editor window to play it when settings have their own window", async () => {
    // WebKit lets only one window's Web Audio be heard at a time: a preview
    // played in the settings window silenced the editor's typing sounds.
    await previewTypingSound({ sound: "cherry-mx-brown", volume: 0.3 }, "settings");
    expect(events.emitTo).toHaveBeenCalledWith("main", SOUND_PREVIEW_EVENT, { sound: "cherry-mx-brown", volume: 0.3 });
    expect(audio.loadTypingSound).not.toHaveBeenCalled();
    expect(audio.playTyping).not.toHaveBeenCalled();
  });

  it("plays it right away inside the editor window", async () => {
    await previewTypingSound({ sound: "topre", volume: 0.5 }, "main");
    expect(events.emitTo).not.toHaveBeenCalled();
    expect(audio.setTypingVolume).toHaveBeenCalledWith(0.5);
    expect(audio.loadTypingSound).toHaveBeenCalledWith("topre");
    expect(audio.playTyping).toHaveBeenCalledWith("Space");
  });

  it("plays it in the settings window when the editor cannot be reached", async () => {
    events.emitTo.mockRejectedValueOnce(new Error("no main window"));
    await previewTypingSound({ sound: "cherrymx", volume: 0.4 }, "settings");
    expect(audio.playTyping).toHaveBeenCalledWith("Space");
  });

  it("plays nothing for no sound", async () => {
    await previewTypingSound({ sound: "none", volume: 0.4 }, "settings");
    expect(events.emitTo).not.toHaveBeenCalled();
    expect(audio.playTyping).not.toHaveBeenCalled();
  });
});

describe("listenForSoundPreviews", () => {
  it("plays the previews the settings window asks for", async () => {
    await listenForSoundPreviews();
    expect(events.listen).toHaveBeenCalledWith(SOUND_PREVIEW_EVENT, expect.any(Function));
    const handler = events.listen.mock.calls[0]![1] as (e: { payload: unknown }) => void;
    handler({ payload: { sound: "cherry-mx-brown", volume: 0.2 } });
    await Promise.resolve();
    expect(audio.setTypingVolume).toHaveBeenCalledWith(0.2);
    expect(audio.loadTypingSound).toHaveBeenCalledWith("cherry-mx-brown");
    await vi.waitFor(() => expect(audio.playTyping).toHaveBeenCalledWith("Space"));
  });

  it("ignores a malformed request", async () => {
    await listenForSoundPreviews();
    const handler = events.listen.mock.calls[0]![1] as (e: { payload: unknown }) => void;
    handler({ payload: { sound: "../../etc", volume: "loud" } });
    await Promise.resolve();
    expect(audio.loadTypingSound).not.toHaveBeenCalled();
  });
});
