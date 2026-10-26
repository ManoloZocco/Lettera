import { describe, expect, it, vi } from "vitest";
import { audioManager } from "@/lib/audio";
import { ambientEngine, type AmbientTarget } from "@/lib/ambient-engine";
import { muteUntilAsked, setSound, soundIsOn } from "./sound";

describe("i suoni della prova", () => {
  it("restano spenti, e non si scaricano, finché la pagina non li accende", async () => {
    const load = vi.spyOn(audioManager, "loadTypingSound").mockResolvedValue();
    const preload = vi.spyOn(audioManager, "preloadTypingSounds").mockResolvedValue();
    const apply = vi.spyOn(ambientEngine, "apply").mockImplementation(() => {});
    vi.spyOn(audioManager, "unlock").mockImplementation(() => {});
    vi.spyOn(ambientEngine, "unlock").mockImplementation(() => {});
    muteUntilAsked();
    const target = { playing: true, volume: 0.3, channels: {} } as unknown as AmbientTarget;

    await audioManager.loadTypingSound("cherry-mx-brown");
    await audioManager.preloadTypingSounds();
    ambientEngine.apply(target);
    expect(soundIsOn()).toBe(false);
    expect(load).not.toHaveBeenCalled();
    expect(preload).not.toHaveBeenCalled();
    expect(apply).toHaveBeenLastCalledWith({ ...target, playing: false });

    setSound(true);
    expect(load).toHaveBeenCalledWith("cherry-mx-brown");
    expect(preload).toHaveBeenCalled();
    expect(apply).toHaveBeenLastCalledWith(target);
  });
});
