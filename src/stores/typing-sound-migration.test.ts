import { describe, expect, it } from "vitest";
import { useAppStore } from "./app-store";

describe("retired typing sounds", () => {
  it.each(["typewriter", "mechanical", "click"])(
    "replaces the removed %s sound with a recorded pack",
    (retired) => {
      useAppStore.getState().loadSettings({ typingSound: retired as never });
      expect(useAppStore.getState().settings.typingSound).toBe("cherrymx");
    },
  );

  it("keeps a pack the user actually chose", () => {
    useAppStore.getState().loadSettings({ typingSound: "topre" });
    expect(useAppStore.getState().settings.typingSound).toBe("topre");

    useAppStore.getState().loadSettings({ typingSound: "cherry-mx-brown" });
    expect(useAppStore.getState().settings.typingSound).toBe("cherry-mx-brown");
  });

  it("keeps typing sounds switched off", () => {
    useAppStore.getState().loadSettings({ typingSound: "none" });
    expect(useAppStore.getState().settings.typingSound).toBe("none");
  });

  it("also migrates a value arriving from the settings window", () => {
    useAppStore.getState().syncSettings({ typingSound: "click" as never });
    expect(useAppStore.getState().settings.typingSound).toBe("cherrymx");
  });
});
