import { beforeEach, describe, expect, it } from "vitest";
import { useAppStore, type AppSettings } from "../src/stores/app-store";

/** A settings file written by a version that only had the onboarding tour. */
const legacySettingsFile = {
  themeMode: "dark",
  fontSize: 21,
  onboardingSeen: true,
} as unknown as Partial<AppSettings>;

/**
 * The Welcome window opens whenever `welcomeSeen` is false, so these tests
 * pin down exactly when a settings file leaves it false — including the case
 * that matters on release day: an existing install upgrading from a version
 * that only had the old onboarding tour.
 */
describe("welcomeSeen", () => {
  beforeEach(() => {
    useAppStore.setState(useAppStore.getInitialState());
  });

  it("starts false, so a fresh install opens the Welcome window", () => {
    expect(useAppStore.getState().settings.welcomeSeen).toBe(false);
  });

  it("stays false when upgrading from a settings file that predates it", () => {
    useAppStore.getState().loadSettings(legacySettingsFile);

    const { settings } = useAppStore.getState();
    expect(settings.welcomeSeen).toBe(false);
    // The rest of the file still loads: nothing the user had chosen is lost.
    expect(settings.themeMode).toBe("dark");
    expect(settings.fontSize).toBe(21);
  });

  it("does not carry the retired onboarding flag into future saves", () => {
    useAppStore.getState().loadSettings(legacySettingsFile);
    expect("onboardingSeen" in useAppStore.getState().settings).toBe(false);
  });

  it("stays true once the window has been finished or skipped", () => {
    useAppStore.getState().setWelcomeSeen(true);
    expect(useAppStore.getState().settings.welcomeSeen).toBe(true);

    // Loading a file that predates the flag must not reopen the window.
    useAppStore.getState().loadSettings({ themeMode: "sepia" });
    expect(useAppStore.getState().settings.welcomeSeen).toBe(true);
  });

  it("reopens the window when the user asks to see it again", () => {
    useAppStore.getState().setWelcomeSeen(true);
    useAppStore.getState().setWelcomeSeen(false);
    expect(useAppStore.getState().settings.welcomeSeen).toBe(false);
  });
});
