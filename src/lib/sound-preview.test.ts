import { beforeEach, describe, expect, it, vi } from "vitest";

const audio = vi.hoisted(() => ({
  preloadTypingSounds: vi.fn(() => Promise.resolve()),
  setTypingVolume: vi.fn(),
  loadTypingSound: vi.fn(() => Promise.resolve()),
  strikeTyping: vi.fn(),
}));
vi.mock("@/lib/audio", () => ({ audioManager: audio, TYPING_SOUNDS: ["cherrymx", "cherry-mx-brown"] }));

const events = vi.hoisted(() => ({
  emitTo: vi.fn((..._args: unknown[]) => Promise.resolve()),
  listen: vi.fn((..._args: unknown[]) => Promise.resolve(() => {})),
}));
vi.mock("@tauri-apps/api/event", () => events);

import {
  listenForSoundPreviews,
  preloadTypingSounds,
  previewTypingSound,
  SOUND_PRELOAD_EVENT,
  SOUND_PREVIEW_EVENT,
} from "./sound-preview";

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
    expect(audio.strikeTyping).not.toHaveBeenCalled();
  });

  it("plays a keystroke right away inside the editor window", async () => {
    await previewTypingSound({ sound: "cherry-mx-brown", volume: 0.5 }, "main");
    expect(events.emitTo).not.toHaveBeenCalled();
    expect(audio.setTypingVolume).toHaveBeenCalledWith(0.5);
    expect(audio.loadTypingSound).toHaveBeenCalledWith("cherry-mx-brown");
    expect(audio.strikeTyping).toHaveBeenCalledWith("Space");
  });

  it("never opens audio in the settings window, even when the editor cannot be reached", async () => {
    // Its own context would keep the output and leave the editor mute.
    vi.spyOn(console, "warn").mockImplementation(() => {});
    events.emitTo.mockRejectedValue(new Error("no main window"));
    await previewTypingSound({ sound: "cherrymx", volume: 0.4 }, "settings");
    await preloadTypingSounds("settings");
    expect(audio.loadTypingSound).not.toHaveBeenCalled();
    expect(audio.preloadTypingSounds).not.toHaveBeenCalled();
    expect(audio.strikeTyping).not.toHaveBeenCalled();
    events.emitTo.mockReset();
    events.emitTo.mockImplementation(() => Promise.resolve());
  });

  it("plays nothing for no sound", async () => {
    await previewTypingSound({ sound: "none", volume: 0.4 }, "settings");
    expect(events.emitTo).not.toHaveBeenCalled();
    expect(audio.strikeTyping).not.toHaveBeenCalled();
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
    await vi.waitFor(() => expect(audio.strikeTyping).toHaveBeenCalledWith("Space"));
  });

  it("ignores a malformed request", async () => {
    await listenForSoundPreviews();
    const handler = events.listen.mock.calls[0]![1] as (e: { payload: unknown }) => void;
    handler({ payload: { sound: "../../etc", volume: "loud" } });
    await Promise.resolve();
    expect(audio.loadTypingSound).not.toHaveBeenCalled();
  });
});

describe("preloadTypingSounds", () => {
  it("has the editor window decode the packs when settings have their own window", async () => {
    await preloadTypingSounds("settings");
    expect(events.emitTo).toHaveBeenCalledWith("main", SOUND_PRELOAD_EVENT, null);
    expect(audio.preloadTypingSounds).not.toHaveBeenCalled();
  });

  it("decodes them right away inside the editor window", async () => {
    await preloadTypingSounds("main");
    expect(audio.preloadTypingSounds).toHaveBeenCalled();
  });

  it("is answered by the editor window", async () => {
    await listenForSoundPreviews();
    const preload = events.listen.mock.calls.find((c) => c[0] === SOUND_PRELOAD_EVENT);
    expect(preload).toBeDefined();
    (preload![1] as () => void)();
    expect(audio.preloadTypingSounds).toHaveBeenCalled();
  });
});
