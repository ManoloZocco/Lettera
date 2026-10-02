import { describe, expect, it } from "vitest";
import { useAppStore } from "./app-store";

describe("retired ambient sounds", () => {
  it.each([
    ["rain", "rain-countryside"],
    ["forest", "stream-forest"],
  ])("replaces the synthesized %s with a recording", (retired, recording) => {
    useAppStore.getState().loadSettings({ ambientSound: retired as never });
    expect(useAppStore.getState().settings.ambientSound).toBe(recording);
  });

  it("keeps a sound that still exists", () => {
    useAppStore.getState().loadSettings({ ambientSound: "whitenoise" });
    expect(useAppStore.getState().settings.ambientSound).toBe("whitenoise");

    useAppStore.getState().loadSettings({ ambientSound: "waves-baltic" });
    expect(useAppStore.getState().settings.ambientSound).toBe("waves-baltic");
  });

  it("leaves the setting alone when the file does not mention it", () => {
    useAppStore.getState().loadSettings({ ambientSound: "cafe-tokyo" });
    useAppStore.getState().loadSettings({ typingSound: "topre" });
    expect(useAppStore.getState().settings.ambientSound).toBe("cafe-tokyo");
  });

  it("also migrates a value arriving from the settings window", () => {
    useAppStore.getState().syncSettings({ ambientSound: "forest" as never });
    expect(useAppStore.getState().settings.ambientSound).toBe("stream-forest");
  });
});
